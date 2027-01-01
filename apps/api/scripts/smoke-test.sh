#!/usr/bin/env bash
# Behavior smoke test for @arvify/api. Drives the real Worker surface over HTTP
# against a local wrangler dev server with a local D1 simulation.
# Exits nonzero on the first failed expectation.
set -u

cd "$(dirname "$0")/.." || exit 1
PORT="${SMOKE_PORT:-8799}"
BASE="http://localhost:${PORT}"
JAR="$(mktemp)"
WORK_DIR="$(mktemp -d)"
LOG="$WORK_DIR/server.log"
EMAIL="smoke-$(date +%s)-$$@example.com"
ADMIN_EMAIL="admin-$(date +%s)-$$@example.com"
WL_EMAIL="waiter-$(date +%s)-$$@example.com"
ADMIN_JAR="$(mktemp)"
PASS=0

WRANGLER="./node_modules/.bin/wrangler"
[ -x "$WRANGLER" ] || WRANGLER="bunx wrangler"

HAD_DEV_VARS=0
[ -f .dev.vars ] && HAD_DEV_VARS=1 && cp .dev.vars .dev.vars.smoke-backup
cleanup() {
  [ -n "${SERVER_PID:-}" ] && kill "$SERVER_PID" 2>/dev/null
  rm -f .dev.vars "$JAR" "$ADMIN_JAR"
  [ -n "${WORK_DIR:-}" ] && rm -rf "$WORK_DIR"
  [ "$HAD_DEV_VARS" = 1 ] && mv .dev.vars.smoke-backup .dev.vars
  return 0
}
trap cleanup EXIT

cat > .dev.vars <<EOF
BETTER_AUTH_SECRET=smoke-test-secret-at-least-32-chars-long
BETTER_AUTH_URL=${BASE}
WEB_ORIGIN=http://localhost:3000
CONNECTIONS_ENCRYPTION_KEY=$(printf 'ab%.0s' $(seq 1 32))
ADMIN_EMAILS=${ADMIN_EMAIL}
EOF

step() { echo "[$1] $2"; }
ms() { date +%s%3N; }
fail() { echo "FAIL: $1" >&2; echo "--- server log tail ---" >&2; tail -n 30 "$LOG" >&2; exit 1; }
expect_status() { # name expected actual
  if [ "$2" != "$3" ]; then fail "$1 expected HTTP $2 got $3"; fi
  PASS=$((PASS + 1)); echo "PASS: $1 (HTTP $3)"
}

$WRANGLER d1 migrations apply DB --local >/dev/null 2>&1 || fail "local D1 migrations apply"

$WRANGLER dev --port "$PORT" --local >"$LOG" 2>&1 &
SERVER_PID=$!
READY=0
for _ in $(seq 1 60); do
  curl -sf "${BASE}/api/health" >/dev/null 2>&1 && READY=1 && break
  sleep 1
done
[ "$READY" = 1 ] || fail "server did not become ready on ${BASE}"

T0=$(ms); CODE=$(curl -s -o "$WORK_DIR"/smoke-signup.json -w '%{http_code}' -c "$JAR" -X POST "${BASE}/api/auth/sign-up/email" -H 'content-type: application/json' -d "{\"email\":\"${EMAIL}\",\"password\":\"password123\",\"name\":\"Smoke User\"}")
expect_status "sign-up" 200 "$CODE"; step timing "sign-up $(( $(ms) - T0 ))ms"
[ "$(jq -r .user.email "$WORK_DIR"/smoke-signup.json)" = "$EMAIL" ] || fail "sign-up email mismatch"

CODE=$(curl -s -o "$WORK_DIR"/smoke-session.json -w '%{http_code}' -b "$JAR" "${BASE}/api/auth/get-session")
expect_status "get-session" 200 "$CODE"
[ "$(jq -r .user.email "$WORK_DIR"/smoke-session.json)" = "$EMAIL" ] || fail "session email mismatch"

CODE=$(curl -s -o "$WORK_DIR"/smoke-balance.json -w '%{http_code}' -b "$JAR" "${BASE}/api/credits/balance")
expect_status "balance after sign-up" 200 "$CODE"
[ "$(jq .balance "$WORK_DIR"/smoke-balance.json)" = "50" ] || fail "expected balance 50 got $(cat "$WORK_DIR"/smoke-balance.json)"

CODE=$(curl -s -o "$WORK_DIR"/smoke-spend.json -w '%{http_code}' -b "$JAR" -X POST "${BASE}/api/credits/spend" -H 'content-type: application/json' -d '{"amount":10,"description":"smoke spend","idempotencyKey":"smoke-1"}')
expect_status "spend 10" 200 "$CODE"
[ "$(jq .balance "$WORK_DIR"/smoke-spend.json)" = "40" ] || fail "expected balance 40 after spend"

CODE=$(curl -s -o "$WORK_DIR"/smoke-spend2.json -w '%{http_code}' -b "$JAR" -X POST "${BASE}/api/credits/spend" -H 'content-type: application/json' -d '{"amount":10,"description":"smoke spend","idempotencyKey":"smoke-1"}')
expect_status "spend replay" 200 "$CODE"
[ "$(jq .duplicate "$WORK_DIR"/smoke-spend2.json)" = "true" ] || fail "replay must return duplicate:true"

CODE=$(curl -s -o /dev/null -w '%{http_code}' -b "$JAR" -X POST "${BASE}/api/credits/spend" -H 'content-type: application/json' -d '{"amount":9999,"description":"overspend","idempotencyKey":"smoke-overspend"}')
expect_status "overspend rejected" 402 "$CODE"

# 10 parallel spends of 10 against balance 40: exactly 4 succeed, balance ends at 0, never negative.
CODES=$(mktemp)
PIDS=""
for i in $(seq 1 10); do
  ( curl -s -o /dev/null -w '%{http_code}\n' -b "$JAR" -X POST "${BASE}/api/credits/spend" -H 'content-type: application/json' -d "{\"amount\":10,\"description\":\"parallel\",\"idempotencyKey\":\"smoke-par-${i}\"}" >> "$CODES" ) &
  PIDS="$PIDS $!"
done
# Wait only for the curl jobs. A bare wait would also wait for the server.
for p in $PIDS; do wait "$p"; done
SUCC=$(grep -c '^200$' "$CODES" || true)
[ "$SUCC" = "4" ] || fail "parallel spends expected 4 successes got ${SUCC} (codes: $(sort "$CODES" | tr '\n' ' '))"
PASS=$((PASS + 1)); echo "PASS: parallel spends exactly 4 of 10 succeed"
rm -f "$CODES"

# Sum the ledger directly. A balance read would refill 0 back to 50 first.
CODE=$(curl -s -o "$WORK_DIR"/smoke-tx.json -w '%{http_code}' -b "$JAR" "${BASE}/api/credits/transactions?limit=100")
expect_status "transactions after parallel spends" 200 "$CODE"
SUM=$(jq '[.transactions[].amount] | add // 0' "$WORK_DIR"/smoke-tx.json)
[ "$SUM" = "0" ] || fail "expected ledger sum 0 after parallel spends got ${SUM}"

CODE=$(curl -s -o /dev/null -w '%{http_code}' -X POST "${BASE}/api/waitlist" -H 'content-type: application/json' -d "{\"email\":\"${WL_EMAIL}\",\"planInterest\":\"team\",\"message\":\"Please let me in admin\"}")
expect_status "join waitlist with message" 201 "$CODE"

CODE=$(curl -s -o /dev/null -w '%{http_code}' -b "$JAR" "${BASE}/api/admin/waitlist")
expect_status "non-admin denied waitlist" 403 "$CODE"

CODE=$(curl -s -o /dev/null -w '%{http_code}' -c "$ADMIN_JAR" -X POST "${BASE}/api/auth/sign-up/email" -H 'content-type: application/json' -d "{\"email\":\"${ADMIN_EMAIL}\",\"password\":\"password123\",\"name\":\"Smoke Admin\"}")
expect_status "admin sign-up" 200 "$CODE"

CODE=$(curl -s -o "$WORK_DIR"/smoke-admin.json -w '%{http_code}' -b "$ADMIN_JAR" "${BASE}/api/admin/waitlist")
expect_status "admin lists waitlist" 200 "$CODE"
jq -e --arg e "$WL_EMAIL" '.entries[] | select(.email == $e and .message == "Please let me in admin" and .planInterest == "team")' "$WORK_DIR"/smoke-admin.json >/dev/null || fail "admin list missing waitlist entry with message"
PASS=$((PASS + 1)); echo "PASS: admin sees entry with message"
WL_ID=$(jq -r --arg e "$WL_EMAIL" '.entries[] | select(.email == $e) | .id' "$WORK_DIR"/smoke-admin.json | head -n 1)

CODE=$(curl -s -o /dev/null -w '%{http_code}' -b "$ADMIN_JAR" -X POST "${BASE}/api/admin/waitlist/${WL_ID}/mail" -H 'content-type: application/json' -d '{"subject":"Your invite","body":"You are in."}')
expect_status "mail not configured returns 503" 503 "$CODE"

TOKEN=$(curl -s -b "$JAR" "${BASE}/api/auth/get-session" | jq -r '.session.token')
CODE=$(curl -s -o "$WORK_DIR"/smoke-sanitize.json -w '%{http_code}' -H "Authorization: Bearer ${TOKEN}" -X POST "${BASE}/api/templates/sanitize" -H 'content-type: application/json' -d '{"content":"key = sk_live_1234567890abcdef"}')
expect_status "sanitize with bearer" 200 "$CODE"
grep -q 'REDACTED' "$WORK_DIR"/smoke-sanitize.json || fail "sanitize did not redact"

CODE=$(curl -s -o /dev/null -w '%{http_code}' -H "Authorization: Bearer ${TOKEN}" -X POST "${BASE}/api/copilot/chat" -H 'content-type: application/json' -d '{"messages":[{"role":"user","content":"Say hi"}]}')
if [ "$CODE" = "401" ]; then fail "copilot chat rejected a valid bearer token"; fi
PASS=$((PASS + 1)); echo "PASS: copilot chat accepts bearer (HTTP $CODE)"

CODE=$(curl -s -o "$WORK_DIR"/smoke-conn.json -w '%{http_code}' -b "$JAR" -X POST "${BASE}/api/connections" -H 'content-type: application/json' -d '{"appId":"smoke-app","name":"Smoke Conn","payload":{"apiKey":"sk-test-secret-1234"}}')
expect_status "create connection" 201 "$CODE"
grep -q 'sk-test-secret-1234' "$WORK_DIR"/smoke-conn.json && fail "plaintext secret leaked in connection response"
grep -q '1234' "$WORK_DIR"/smoke-conn.json || fail "masked preview missing last4"
PASS=$((PASS + 1)); echo "PASS: connection response masks secret"
CONN_ID=$(jq -r .connection.id "$WORK_DIR"/smoke-conn.json)

BIG_PAYLOAD=$(jq -n '{apiKey:"x",k1:"1",k2:"2",k3:"3",k4:"4",k5:"5",k6:"6",k7:"7",k8:"8",k9:"9",k10:"10",k11:"11",k12:"12",k13:"13",k14:"14",k15:"15",k16:"16",k17:"17",k18:"18",k19:"19",k20:"20"}')
CODE=$(curl -s -o /dev/null -w '%{http_code}' -b "$JAR" -X POST "${BASE}/api/connections" -H 'content-type: application/json' -d "{\"appId\":\"smoke-app\",\"name\":\"Too Big\",\"payload\":${BIG_PAYLOAD}}")
expect_status "oversized payload rejected" 400 "$CODE"

CODE=$(curl -s -o /dev/null -w '%{http_code}' -b "$JAR" -X DELETE "${BASE}/api/connections/${CONN_ID}")
expect_status "delete connection" 200 "$CODE"
CODE=$(curl -s -o /dev/null -w '%{http_code}' -b "$JAR" "${BASE}/api/connections/${CONN_ID}")
expect_status "deleted connection 404" 404 "$CODE"

HDRS=$(curl -s -i -X OPTIONS "${BASE}/api/credits/balance" -H 'Origin: http://localhost:3000' -H 'Access-Control-Request-Method: GET' | tr -d '\r')
echo "$HDRS" | grep -qi 'access-control-allow-origin: http://localhost:3000' || fail "CORS origin missing"
echo "$HDRS" | grep -qi 'access-control-allow-credentials: true' || fail "CORS credentials header missing"
PASS=$((PASS + 1)); echo "PASS: CORS credentials for web origin"

BODY=$(curl -s "${BASE}/nope")
echo "$BODY" | jq -e '.ok == false' >/dev/null 2>&1 || fail "unknown path must return JSON ok:false got ${BODY}"
PASS=$((PASS + 1)); echo "PASS: unknown path returns JSON"

echo "ALL PASS (${PASS} checks)"
