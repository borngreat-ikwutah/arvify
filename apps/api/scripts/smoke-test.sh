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
RUN_ID="$(date +%s)-$$"
WL_EMAIL="waiter-$(date +%s)-$$@example.com"
ADMIN_JAR="$(mktemp)"
OTHER_EMAIL="other-$(date +%s)-$$@example.com"
OTHER_JAR="$(mktemp)"
PASS=0

WRANGLER="./node_modules/.bin/wrangler"
[ -x "$WRANGLER" ] || WRANGLER="bunx wrangler"

HAD_DEV_VARS=0
[ -f .dev.vars ] && HAD_DEV_VARS=1 && cp .dev.vars .dev.vars.smoke-backup
cleanup() {
  [ -n "${SERVER_PID:-}" ] && kill "$SERVER_PID" 2>/dev/null
  rm -f .dev.vars "$JAR" "$ADMIN_JAR" "$OTHER_JAR"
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

CODE=$(curl -s -o "$WORK_DIR"/smoke-reset-unknown.json -w '%{http_code}' -X POST "${BASE}/api/auth/request-password-reset" -H 'content-type: application/json' -d '{"email":"nobody-reset@example.com"}')
[ "$CODE" != "500" ] || fail "password reset for unknown email must not 500 (got HTTP $CODE)"
PASS=$((PASS + 1)); echo "PASS: password reset unknown email does not 500 (HTTP $CODE)"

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

# Workspaces + workflows persistence (PR3).
CODE=$(curl -s -o "$WORK_DIR"/smoke-ws.json -w '%{http_code}' -b "$JAR" -X POST "${BASE}/api/workspaces" -H 'content-type: application/json' -d "{\"id\":\"smoke-ws-1-${RUN_ID}\",\"name\":\"Smoke Workspace\",\"description\":\"created by smoke\",\"visibility\":\"public\"}")
expect_status "create workspace forces private" 201 "$CODE"
[ "$(jq -r .workspace.visibility "$WORK_DIR"/smoke-ws.json)" = "private" ] || fail "workspace visibility must be forced private on create"
PASS=$((PASS + 1)); echo "PASS: create forces private visibility"
WS_ID=$(jq -r .workspace.id "$WORK_DIR"/smoke-ws.json)

CODE=$(curl -s -o "$WORK_DIR"/smoke-ws-get.json -w '%{http_code}' -b "$JAR" "${BASE}/api/workspaces/${WS_ID}")
expect_status "read workspace back" 200 "$CODE"
[ "$(jq -r .workspace.name "$WORK_DIR"/smoke-ws-get.json)" = "Smoke Workspace" ] || fail "workspace name mismatch on read-back"
PASS=$((PASS + 1)); echo "PASS: workspace read-back name"

CODE=$(curl -s -o "$WORK_DIR"/smoke-ws-list.json -w '%{http_code}' -b "$JAR" "${BASE}/api/workspaces")
expect_status "list workspaces" 200 "$CODE"
jq -e --arg id "$WS_ID" '.workspaces[] | select(.id == $id)' "$WORK_DIR"/smoke-ws-list.json >/dev/null || fail "owner list missing new workspace"
PASS=$((PASS + 1)); echo "PASS: owner list contains workspace"

CODE=$(curl -s -o "$WORK_DIR"/smoke-wf.json -w '%{http_code}' -b "$JAR" -X POST "${BASE}/api/workflows" -H 'content-type: application/json' -d "{\"id\":\"smoke-wf-1-${RUN_ID}\",\"title\":\"Smoke Flow\",\"description\":\"two steps\",\"steps\":[{\"appId\":\"gmail\",\"actionId\":\"send_email\",\"config\":{\"to\":\"a@example.com\"}},{\"appId\":\"slack\",\"actionId\":\"post_message\",\"position\":5}]}")
expect_status "create workflow with steps" 201 "$CODE"
[ "$(jq '.workflow.steps | length' "$WORK_DIR"/smoke-wf.json)" = "2" ] || fail "workflow must have 2 steps"
[ "$(jq -r '.workflow.steps[0].appId' "$WORK_DIR"/smoke-wf.json)" = "gmail" ] || fail "first step appId mismatch"
[ "$(jq '.workflow.steps[1].position' "$WORK_DIR"/smoke-wf.json)" = "5" ] || fail "second step position must be 5"
PASS=$((PASS + 1)); echo "PASS: workflow steps persisted in order"
WF_ID=$(jq -r .workflow.id "$WORK_DIR"/smoke-wf.json)

CODE=$(curl -s -o "$WORK_DIR"/smoke-wf-dup.json -w '%{http_code}' -b "$JAR" -X POST "${BASE}/api/workflows" -H 'content-type: application/json' -d '{"title":"Dup Flow","steps":[{"appId":"a","actionId":"x","position":0},{"appId":"b","actionId":"y","position":0}]}')
expect_status "duplicate step position rejected" 400 "$CODE"

CODE=$(curl -s -o "$WORK_DIR"/smoke-wf-reorder.json -w '%{http_code}' -b "$JAR" -X PATCH "${BASE}/api/workflows/${WF_ID}" -H 'content-type: application/json' -d '{"steps":[{"appId":"slack","actionId":"post_message","position":0},{"appId":"gmail","actionId":"send_email","position":1}]}')
expect_status "reorder workflow steps" 200 "$CODE"
CODE=$(curl -s -o "$WORK_DIR"/smoke-wf-get.json -w '%{http_code}' -b "$JAR" "${BASE}/api/workflows/${WF_ID}")
expect_status "read workflow back" 200 "$CODE"
[ "$(jq -r '.workflow.steps[0].appId' "$WORK_DIR"/smoke-wf-get.json)" = "slack" ] || fail "reordered first step must be slack"
PASS=$((PASS + 1)); echo "PASS: workflow read-back after reorder"

CODE=$(curl -s -o /dev/null -w '%{http_code}' -c "$OTHER_JAR" -X POST "${BASE}/api/auth/sign-up/email" -H 'content-type: application/json' -d "{\"email\":\"${OTHER_EMAIL}\",\"password\":\"password123\",\"name\":\"Smoke Other\"}")
expect_status "second user sign-up" 200 "$CODE"

CODE=$(curl -s -o "$WORK_DIR"/smoke-other-ws.json -w '%{http_code}' -b "$OTHER_JAR" "${BASE}/api/workspaces")
expect_status "second user lists workspaces" 200 "$CODE"
jq -e --arg id "$WS_ID" 'any(.workspaces[]; .id == $id) | not' "$WORK_DIR"/smoke-other-ws.json >/dev/null || fail "private workspace leaked into second user's list"
PASS=$((PASS + 1)); echo "PASS: private workspace hidden from second user"

CODE=$(curl -s -o /dev/null -w '%{http_code}' -b "$OTHER_JAR" -X PATCH "${BASE}/api/workspaces/${WS_ID}" -H 'content-type: application/json' -d '{"name":"Hijacked"}')
expect_status "second user cannot mutate workspace" 403 "$CODE"

CODE=$(curl -s -o /dev/null -w '%{http_code}' -b "$OTHER_JAR" "${BASE}/api/workflows/${WF_ID}")
expect_status "second user cannot read private workflow" 403 "$CODE"

CODE=$(curl -s -o /dev/null -w '%{http_code}' -b "$OTHER_JAR" -X DELETE "${BASE}/api/workflows/${WF_ID}")
expect_status "second user cannot delete workflow" 403 "$CODE"

CODE=$(curl -s -o "$WORK_DIR"/smoke-ws-public.json -w '%{http_code}' -b "$JAR" -X PATCH "${BASE}/api/workspaces/${WS_ID}" -H 'content-type: application/json' -d '{"visibility":"public"}')
expect_status "owner can change visibility" 200 "$CODE"
[ "$(jq -r .workspace.visibility "$WORK_DIR"/smoke-ws-public.json)" = "public" ] || fail "owner visibility change must apply"
PASS=$((PASS + 1)); echo "PASS: owner visibility change applies"

# Publish / share / public reads (PR4).
CODE=$(curl -s -o "$WORK_DIR"/smoke-pub-wf.json -w '%{http_code}' -b "$JAR" -X POST "${BASE}/api/workflows" -H 'content-type: application/json' -d "{\"id\":\"smoke-pub-wf-1\",\"workspaceId\":\"${WS_ID}\",\"title\":\"Publish Flow\",\"description\":\"clean publish target\",\"steps\":[{\"appId\":\"gmail\",\"actionId\":\"send_email\",\"config\":{\"to\":\"a@example.com\"}}]}")
expect_status "create publish workflow in workspace" 201 "$CODE"
[ "$(jq -r .workflow.workspaceId "$WORK_DIR"/smoke-pub-wf.json)" = "$WS_ID" ] || fail "workflow workspaceId must persist"
[ "$(jq -r .workflow.visibility "$WORK_DIR"/smoke-pub-wf.json)" = "private" ] || fail "workflow visibility must be forced private on create"
PASS=$((PASS + 1)); echo "PASS: workflow workspaceId persisted and visibility forced private"
PUB_WF_ID=$(jq -r .workflow.id "$WORK_DIR"/smoke-pub-wf.json)

CODE=$(curl -s -o "$WORK_DIR"/smoke-secret-wf.json -w '%{http_code}' -b "$JAR" -X POST "${BASE}/api/workflows" -H 'content-type: application/json' -d "{\"id\":\"smoke-secret-wf-1\",\"workspaceId\":\"${WS_ID}\",\"title\":\"Secret Flow\",\"steps\":[{\"appId\":\"slack\",\"actionId\":\"post_message\",\"config\":{\"apiKey\":\"sk_live_1234567890abcdef\"}}]}")
expect_status "create secret workflow in workspace" 201 "$CODE"
SECRET_WF_ID=$(jq -r .workflow.id "$WORK_DIR"/smoke-secret-wf.json)

CODE=$(curl -s -o "$WORK_DIR"/smoke-publish-blocked.json -w '%{http_code}' -b "$JAR" -X POST "${BASE}/api/publish" -H 'content-type: application/json' -d "{\"workspaceId\":\"${WS_ID}\",\"visibility\":\"public\"}")
expect_status "publish blocked by planted secret step" 422 "$CODE"
jq -e '.findings[] | select(.severity == "high")' "$WORK_DIR"/smoke-publish-blocked.json >/dev/null || fail "blocked publish must return high findings"
PASS=$((PASS + 1)); echo "PASS: blocked publish returns high findings"
grep -q 'sk_live_1234567890abcdef' "$WORK_DIR"/smoke-publish-blocked.json && fail "secret leaked in blocked publish response"
PASS=$((PASS + 1)); echo "PASS: blocked publish response hides the secret value"

CODE=$(curl -s -o /dev/null -w '%{http_code}' "${BASE}/api/public/workflows/${PUB_WF_ID}")
expect_status "blocked publish creates no listing (public single 404)" 404 "$CODE"

CODE=$(curl -s -o /dev/null -w '%{http_code}' -b "$JAR" -X DELETE "${BASE}/api/workflows/${SECRET_WF_ID}")
expect_status "delete secret workflow" 200 "$CODE"

CODE=$(curl -s -o "$WORK_DIR"/smoke-publish-ok.json -w '%{http_code}' -b "$JAR" -X POST "${BASE}/api/publish" -H 'content-type: application/json' -d "{\"workspaceId\":\"${WS_ID}\",\"visibility\":\"public\"}")
expect_status "clean publish succeeds" 200 "$CODE"
[ "$(jq -r .listing.workflowId "$WORK_DIR"/smoke-publish-ok.json)" = "$PUB_WF_ID" ] || fail "publish listing must reference the clean workflow"
[ "$(jq -r '.listing.requiredApps | index("gmail") != null' "$WORK_DIR"/smoke-publish-ok.json)" = "true" ] || fail "listing requiredApps must derive from step appIds"
PASS=$((PASS + 1)); echo "PASS: clean publish creates listing with requiredApps"

CODE=$(curl -s -o "$WORK_DIR"/smoke-explore.json -w '%{http_code}' "${BASE}/api/public/explore")
expect_status "public explore without auth" 200 "$CODE"
jq -e --arg id "$PUB_WF_ID" '.workflows[] | select(.id == $id)' "$WORK_DIR"/smoke-explore.json >/dev/null || fail "explore missing published workflow"
PASS=$((PASS + 1)); echo "PASS: public explore contains published workflow without auth"

CODE=$(curl -s -o "$WORK_DIR"/smoke-public-wf.json -w '%{http_code}' "${BASE}/api/public/workflows/${PUB_WF_ID}")
expect_status "public single workflow without auth" 200 "$CODE"
[ "$(jq -r '.workflow.steps[0].appId' "$WORK_DIR"/smoke-public-wf.json)" = "gmail" ] || fail "public workflow steps missing"
[ "$(jq -r '.workflow.steps[0].connectionId' "$WORK_DIR"/smoke-public-wf.json)" = "null" ] || fail "public workflow must strip connectionId"
PASS=$((PASS + 1)); echo "PASS: public single read serves sanitized steps without auth"

CODE=$(curl -s -o "$WORK_DIR"/smoke-public-ws.json -w '%{http_code}' "${BASE}/api/public/workspaces/${WS_ID}")
expect_status "public workspace without auth" 200 "$CODE"
jq -e 'any(.workspace.members[]?; has("email")) | not' "$WORK_DIR"/smoke-public-ws.json >/dev/null || fail "public workspace members must not expose emails"
PASS=$((PASS + 1)); echo "PASS: public workspace members have emails removed"

CODE=$(curl -s -o "$WORK_DIR"/smoke-share-wf.json -w '%{http_code}' -b "$JAR" -X POST "${BASE}/api/workflows" -H 'content-type: application/json' -d "{\"id\":\"smoke-share-wf-1-${RUN_ID}\",\"title\":\"Share Flow\",\"steps\":[{\"appId\":\"slack\",\"actionId\":\"post_message\",\"config\":{\"apiKey\":\"sk_live_1234567890abcdef\"}}]}")
expect_status "create workflow to share" 201 "$CODE"
SHARE_WF_ID=$(jq -r .workflow.id "$WORK_DIR"/smoke-share-wf.json)

CODE=$(curl -s -o /dev/null -w '%{http_code}' -b "$OTHER_JAR" -X POST "${BASE}/api/workflows/${SHARE_WF_ID}/share" -H 'content-type: application/json' -d '{"visibility":"public"}')
expect_status "outsider cannot share workflow" 403 "$CODE"

CODE=$(curl -s -o "$WORK_DIR"/smoke-share-blocked.json -w '%{http_code}' -b "$JAR" -X POST "${BASE}/api/workflows/${SHARE_WF_ID}/share" -H 'content-type: application/json' -d '{"visibility":"public"}')
expect_status "share with secret blocked" 422 "$CODE"
jq -e '.findings[] | select(.severity == "high")' "$WORK_DIR"/smoke-share-blocked.json >/dev/null || fail "blocked share must return high findings"
PASS=$((PASS + 1)); echo "PASS: blocked share returns findings"

CODE=$(curl -s -o "$WORK_DIR"/smoke-share-wf-get.json -w '%{http_code}' -b "$JAR" "${BASE}/api/workflows/${SHARE_WF_ID}")
expect_status "read workflow after blocked share" 200 "$CODE"
[ "$(jq -r .workflow.visibility "$WORK_DIR"/smoke-share-wf-get.json)" = "private" ] || fail "blocked share must not change visibility"
PASS=$((PASS + 1)); echo "PASS: blocked share leaves visibility private"

CODE=$(curl -s -o "$WORK_DIR"/smoke-share-ok.json -w '%{http_code}' -b "$JAR" -X POST "${BASE}/api/workflows/${SHARE_WF_ID}/share" -H 'content-type: application/json' -d '{"visibility":"public","autoRedact":true}')
expect_status "share with autoRedact succeeds" 200 "$CODE"
[ "$(jq -r .workflow.visibility "$WORK_DIR"/smoke-share-ok.json)" = "public" ] || fail "autoRedact share must set visibility public"
PASS=$((PASS + 1)); echo "PASS: autoRedact share sets visibility public"

CODE=$(curl -s -o "$WORK_DIR"/smoke-share-wf-redacted.json -w '%{http_code}' -b "$JAR" "${BASE}/api/workflows/${SHARE_WF_ID}")
expect_status "read workflow after autoRedact share" 200 "$CODE"
[ "$(jq -r '.workflow.steps[0].config.apiKey' "$WORK_DIR"/smoke-share-wf-redacted.json)" = "[REDACTED]" ] || fail "autoRedact must persist the sanitized step config"
PASS=$((PASS + 1)); echo "PASS: autoRedact persists sanitized form"

CODE=$(curl -s -o /dev/null -w '%{http_code}' "${BASE}/api/public/workflows/${SHARE_WF_ID}")
expect_status "shared workflow readable signed out" 200 "$CODE"

CODE=$(curl -s -o "$WORK_DIR"/smoke-unpublish.json -w '%{http_code}' -b "$JAR" -X POST "${BASE}/api/publish/unpublish" -H 'content-type: application/json' -d "{\"workspaceId\":\"${WS_ID}\"}")
expect_status "unpublish workspace" 200 "$CODE"

CODE=$(curl -s -o /dev/null -w '%{http_code}' "${BASE}/api/public/workflows/${PUB_WF_ID}")
expect_status "unpublished workflow 404 signed out" 404 "$CODE"

CODE=$(curl -s -o "$WORK_DIR"/smoke-explore-after.json -w '%{http_code}' "${BASE}/api/public/explore")
expect_status "public explore after unpublish" 200 "$CODE"
jq -e --arg id "$PUB_WF_ID" 'any(.workflows[]?; .id == $id) | not' "$WORK_DIR"/smoke-explore-after.json >/dev/null || fail "unpublished workflow still in explore"
PASS=$((PASS + 1)); echo "PASS: unpublish removes workflow from public explore"

CODE=$(curl -s -o /dev/null -w '%{http_code}' -b "$JAR" -X DELETE "${BASE}/api/workflows/${PUB_WF_ID}")
expect_status "delete published workflow" 200 "$CODE"
CODE=$(curl -s -o /dev/null -w '%{http_code}' -b "$JAR" -X DELETE "${BASE}/api/workflows/${SHARE_WF_ID}")
expect_status "delete shared workflow" 200 "$CODE"

CODE=$(curl -s -o /dev/null -w '%{http_code}' -b "$JAR" -X DELETE "${BASE}/api/workflows/${WF_ID}")
expect_status "delete workflow" 200 "$CODE"
CODE=$(curl -s -o /dev/null -w '%{http_code}' -b "$JAR" "${BASE}/api/workflows/${WF_ID}")
expect_status "deleted workflow 404" 404 "$CODE"

# Collaboration + records (PR5): two-user invite/accept, presence,
# activity, knowledge docs, agents, execution runs.
CODE=$(curl -s -o "$WORK_DIR"/smoke-collab-ws.json -w '%{http_code}' -b "$JAR" -X POST "${BASE}/api/workspaces" -H 'content-type: application/json' -d "{\"id\":\"smoke-collab-ws-1-${RUN_ID}\",\"name\":\"Collab Smoke Workspace\",\"description\":\"pr5 collab target\"}")
expect_status "create collab workspace" 201 "$CODE"
COLLAB_WS_ID=$(jq -r .workspace.id "$WORK_DIR"/smoke-collab-ws.json)

CODE=$(curl -s -o /dev/null -w '%{http_code}' -b "$OTHER_JAR" "${BASE}/api/workspaces/${COLLAB_WS_ID}/members")
expect_status "outsider cannot read members" 403 "$CODE"

CODE=$(curl -s -o "$WORK_DIR"/smoke-invite.json -w '%{http_code}' -b "$JAR" -X POST "${BASE}/api/workspaces/${COLLAB_WS_ID}/invites" -H 'content-type: application/json' -d "{\"email\":\"${OTHER_EMAIL}\",\"role\":\"write\"}")
expect_status "owner invites second user" 201 "$CODE"
[ "$(jq -r .invite.status "$WORK_DIR"/smoke-invite.json)" = "pending" ] || fail "invite must start pending"
PASS=$((PASS + 1)); echo "PASS: invite starts pending"
INVITE_ID=$(jq -r .invite.id "$WORK_DIR"/smoke-invite.json)

CODE=$(curl -s -o "$WORK_DIR"/smoke-invites.json -w '%{http_code}' -b "$JAR" "${BASE}/api/workspaces/${COLLAB_WS_ID}/invites")
expect_status "owner lists invites" 200 "$CODE"
jq -e --arg id "$INVITE_ID" '.invites[] | select(.id == $id and .status == "pending")' "$WORK_DIR"/smoke-invites.json >/dev/null || fail "owner invite list missing pending invite"
PASS=$((PASS + 1)); echo "PASS: owner invite list contains invite"

CODE=$(curl -s -o "$WORK_DIR"/smoke-pending-invites.json -w '%{http_code}' -b "$OTHER_JAR" "${BASE}/api/invites/pending")
expect_status "second user lists pending invites" 200 "$CODE"
jq -e --arg id "$INVITE_ID" '.invites[] | select(.id == $id)' "$WORK_DIR"/smoke-pending-invites.json >/dev/null || fail "pending invites missing invite for second user"
[ "$(jq -r --arg id "$INVITE_ID" '.invites[] | select(.id == $id) | .workspaceName' "$WORK_DIR"/smoke-pending-invites.json)" = "Collab Smoke Workspace" ] || fail "pending invite must carry workspaceName"
PASS=$((PASS + 1)); echo "PASS: pending invite carries workspace name"

CODE=$(curl -s -o "$WORK_DIR"/smoke-accept.json -w '%{http_code}' -b "$OTHER_JAR" -X POST "${BASE}/api/invites/accept" -H 'content-type: application/json' -d "{\"workspaceId\":\"${COLLAB_WS_ID}\",\"inviteId\":\"${INVITE_ID}\",\"displayName\":\"Smoke Other\"}")
expect_status "second user accepts invite" 200 "$CODE"
[ "$(jq -r .member.role "$WORK_DIR"/smoke-accept.json)" = "write" ] || fail "accepted member role must be write"
PASS=$((PASS + 1)); echo "PASS: accepted member has invited role"
OTHER_UID=$(jq -r .member.uid "$WORK_DIR"/smoke-accept.json)

CODE=$(curl -s -o /dev/null -w '%{http_code}' -b "$OTHER_JAR" -X POST "${BASE}/api/invites/accept" -H 'content-type: application/json' -d "{\"workspaceId\":\"${COLLAB_WS_ID}\",\"inviteId\":\"${INVITE_ID}\"}")
expect_status "second accept rejected" 409 "$CODE"

CODE=$(curl -s -o "$WORK_DIR"/smoke-members.json -w '%{http_code}' -b "$OTHER_JAR" "${BASE}/api/workspaces/${COLLAB_WS_ID}/members")
expect_status "member lists members" 200 "$CODE"
jq -e --arg uid "$OTHER_UID" '.members[] | select(.uid == $uid and .role == "write")' "$WORK_DIR"/smoke-members.json >/dev/null || fail "accepted user missing from members"
jq -e '.members[] | select(.role == "owner")' "$WORK_DIR"/smoke-members.json >/dev/null || fail "owner missing from members list"
PASS=$((PASS + 1)); echo "PASS: members list shows owner and accepted user"

CODE=$(curl -s -o "$WORK_DIR"/smoke-presence.json -w '%{http_code}' -b "$OTHER_JAR" -X PUT "${BASE}/api/workspaces/${COLLAB_WS_ID}/presence" -H 'content-type: application/json' -d '{"displayName":"Smoke Other","mode":"editing"}')
expect_status "member upserts presence" 200 "$CODE"
CODE=$(curl -s -o "$WORK_DIR"/smoke-presence-list.json -w '%{http_code}' -b "$JAR" "${BASE}/api/workspaces/${COLLAB_WS_ID}/presence")
expect_status "owner lists presence" 200 "$CODE"
jq -e --arg uid "$OTHER_UID" '.presence[] | select(.uid == $uid and .mode == "editing")' "$WORK_DIR"/smoke-presence-list.json >/dev/null || fail "presence list missing upserted member"
PASS=$((PASS + 1)); echo "PASS: presence list shows member"

CODE=$(curl -s -o /dev/null -w '%{http_code}' -b "$OTHER_JAR" -X DELETE "${BASE}/api/workspaces/${COLLAB_WS_ID}/presence/${OTHER_UID}")
expect_status "member removes own presence" 200 "$CODE"

CODE=$(curl -s -o "$WORK_DIR"/smoke-activity.json -w '%{http_code}' -b "$OTHER_JAR" -X POST "${BASE}/api/workspaces/${COLLAB_WS_ID}/activity" -H 'content-type: application/json' -d '{"action":"member_joined","targetName":"Smoke Other"}')
expect_status "member logs activity" 201 "$CODE"
CODE=$(curl -s -o "$WORK_DIR"/smoke-activity-list.json -w '%{http_code}' -b "$JAR" "${BASE}/api/workspaces/${COLLAB_WS_ID}/activity")
expect_status "owner lists activity" 200 "$CODE"
jq -e --arg uid "$OTHER_UID" '.activity[] | select(.actorId == $uid and .action == "member_joined")' "$WORK_DIR"/smoke-activity-list.json >/dev/null || fail "activity list missing member_joined entry"
PASS=$((PASS + 1)); echo "PASS: activity list shows member entry"

CODE=$(curl -s -o "$WORK_DIR"/smoke-kb.json -w '%{http_code}' -b "$JAR" -X POST "${BASE}/api/records/knowledge-docs" -H 'content-type: application/json' -d "{\"id\":\"smoke-kb-1-${RUN_ID}\",\"title\":\"Smoke Runbook\",\"summary\":\"s\",\"markdownContent\":\"# Run\",\"category\":\"runbooks\",\"categoryLabel\":\"Runbooks\",\"scope\":\"repository\",\"workspaceId\":\"${COLLAB_WS_ID}\",\"tags\":[\"smoke\"],\"chunks\":[{\"id\":\"c1\",\"docId\":\"smoke-kb-1-${RUN_ID}\",\"docTitle\":\"Smoke Runbook\",\"scope\":\"repository\",\"heading\":\"Run\",\"text\":\"do the thing\",\"tokensCount\":3,\"order\":0}]}")
expect_status "owner creates knowledge doc in workspace" 201 "$CODE"

CODE=$(curl -s -o "$WORK_DIR"/smoke-kb-ws.json -w '%{http_code}' -b "$OTHER_JAR" "${BASE}/api/records/workspaces/${COLLAB_WS_ID}/knowledge-docs")
expect_status "member fetches workspace knowledge docs" 200 "$CODE"
jq -e --arg id "smoke-kb-1-${RUN_ID}" '.knowledgeDocs[] | select(.id == $id)' "$WORK_DIR"/smoke-kb-ws.json >/dev/null || fail "workspace knowledge fetch missing created doc for member"
PASS=$((PASS + 1)); echo "PASS: workspace knowledge fetch returns doc for member"

CODE=$(curl -s -o "$WORK_DIR"/smoke-kb-outsider.json -w '%{http_code}' -b "$ADMIN_JAR" "${BASE}/api/records/workspaces/${COLLAB_WS_ID}/knowledge-docs")
expect_status "outsider workspace knowledge read is public-only" 200 "$CODE"
jq -e --arg id "smoke-kb-1-${RUN_ID}" 'any(.knowledgeDocs[]?; .id == $id) | not' "$WORK_DIR"/smoke-kb-outsider.json >/dev/null || fail "private workspace doc leaked to outsider"
PASS=$((PASS + 1)); echo "PASS: private workspace doc hidden from outsider"

CODE=$(curl -s -o "$WORK_DIR"/smoke-agent.json -w '%{http_code}' -b "$JAR" -X POST "${BASE}/api/records/agents" -H 'content-type: application/json' -d "{\"id\":\"smoke-agent-1-${RUN_ID}\",\"workspaceId\":\"${COLLAB_WS_ID}\",\"name\":\"Smoke Agent\",\"tagline\":\"t\",\"description\":\"d\",\"avatar\":\"\",\"status\":\"draft\",\"model\":\"m\",\"temperature\":0.5,\"systemPrompt\":\"be helpful\",\"instructions\":[\"one\"],\"tools\":[],\"knowledgeSources\":[],\"memoryConfig\":{\"enabled\":true,\"windowSize\":5,\"memoryType\":\"buffer\"}}")
expect_status "owner creates ai agent" 201 "$CODE"

CODE=$(curl -s -o "$WORK_DIR"/smoke-agents-other.json -w '%{http_code}' -b "$OTHER_JAR" "${BASE}/api/records/agents")
expect_status "second user lists own agents" 200 "$CODE"
jq -e --arg id "smoke-agent-1-${RUN_ID}" 'any(.agents[]?; .id == $id) | not' "$WORK_DIR"/smoke-agents-other.json >/dev/null || fail "first user's agent leaked into second user's list"
PASS=$((PASS + 1)); echo "PASS: agent hidden from second user"

CODE=$(curl -s -o "$WORK_DIR"/smoke-run.json -w '%{http_code}' -b "$JAR" -X POST "${BASE}/api/records/execution-runs" -H 'content-type: application/json' -d "{\"id\":\"smoke-run-1-${RUN_ID}\",\"workflowName\":\"Smoke Flow\",\"platform\":\"arvify\",\"trigger\":\"Manual Trigger\",\"status\":\"success\",\"durationMs\":42,\"startedAt\":\"2026-01-01T00:00:00.000Z\",\"stepsTotal\":2,\"stepsCompleted\":2,\"nodeExecutions\":[{\"nodeId\":\"n1\",\"nodeName\":\"Trigger\",\"status\":\"success\",\"durationMs\":1,\"output\":{}}]}")
expect_status "owner records execution run" 201 "$CODE"

CODE=$(curl -s -o "$WORK_DIR"/smoke-runs.json -w '%{http_code}' -b "$JAR" "${BASE}/api/records/execution-runs")
expect_status "owner lists execution runs" 200 "$CODE"
jq -e --arg id "smoke-run-1-${RUN_ID}" '.runs[] | select(.id == $id and .status == "success")' "$WORK_DIR"/smoke-runs.json >/dev/null || fail "run list missing recorded run"
PASS=$((PASS + 1)); echo "PASS: run list contains recorded run"

# Realtime (PR7): ticket auth + DO presence broadcast + activity broadcast.
CODE=$(curl -s -o /dev/null -w '%{http_code}' -b "$ADMIN_JAR" -X POST "${BASE}/api/workspaces/${COLLAB_WS_ID}/realtime-ticket" -H 'content-type: application/json' -d '{}')
expect_status "outsider cannot get realtime ticket" 403 "$CODE"

CODE=$(curl -s -o /dev/null -w '%{http_code}' "${BASE}/api/workspaces/${COLLAB_WS_ID}/realtime")
expect_status "websocket upgrade without ticket rejected" 401 "$CODE"

CODE=$(curl -s -o "$WORK_DIR"/smoke-ticket-owner.json -w '%{http_code}' -b "$JAR" -X POST "${BASE}/api/workspaces/${COLLAB_WS_ID}/realtime-ticket" -H 'content-type: application/json' -d '{}')
expect_status "owner gets realtime ticket" 200 "$CODE"
TICKET_OWNER=$(jq -r .ticket "$WORK_DIR"/smoke-ticket-owner.json)
[ -n "$TICKET_OWNER" ] && [ "$TICKET_OWNER" != "null" ] || fail "owner ticket empty"
PASS=$((PASS + 1)); echo "PASS: owner ticket non-empty"

CODE=$(curl -s -o "$WORK_DIR"/smoke-ticket-member.json -w '%{http_code}' -b "$OTHER_JAR" -X POST "${BASE}/api/workspaces/${COLLAB_WS_ID}/realtime-ticket" -H 'content-type: application/json' -d '{}')
expect_status "member gets realtime ticket" 200 "$CODE"
TICKET_MEMBER=$(jq -r .ticket "$WORK_DIR"/smoke-ticket-member.json)
[ -n "$TICKET_MEMBER" ] && [ "$TICKET_MEMBER" != "null" ] || fail "member ticket empty"
PASS=$((PASS + 1)); echo "PASS: member ticket non-empty"

OTHER_COOKIE=$(awk '$6 ~ /session_token/ {c=$6"="$7} END {print c}' "$OTHER_JAR")
[ -n "$OTHER_COOKIE" ] || fail "could not extract session cookie for realtime activity post"

cat > "$WORK_DIR"/realtime-check.ts <<'EOF'
const base = process.env.RT_BASE!;
const wsId = process.env.RT_WS_ID!;
const ticketA = process.env.RT_TICKET_A!;
const ticketB = process.env.RT_TICKET_B!;
const otherUid = process.env.RT_OTHER_UID!;
const cookie = process.env.RT_COOKIE!;
const wsBase = base.replace(/^http/, 'ws');

function connect(ticket: string): { ws: WebSocket; messages: any[] } {
  const messages: any[] = [];
  const ws = new WebSocket(`${wsBase}/api/workspaces/${encodeURIComponent(wsId)}/realtime?ticket=${encodeURIComponent(ticket)}`);
  ws.addEventListener('message', (ev: any) => {
    try { messages.push(JSON.parse(String(ev.data))); } catch { /* ignore */ }
  });
  return { ws, messages };
}

async function waitFor(messages: any[], pred: (m: any) => boolean, label: string, timeoutMs = 10000): Promise<any> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const hit = messages.find(pred);
    if (hit) return hit;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error(`timeout waiting for ${label}; got: ${JSON.stringify(messages)}`);
}

const a = connect(ticketA);
await waitFor(a.messages, (m) => m.type === 'snapshot', 'snapshot for client A');
const b = connect(ticketB);
await waitFor(b.messages, (m) => m.type === 'snapshot', 'snapshot for client B');

a.ws.send(JSON.stringify({
  type: 'presence',
  presence: { displayName: 'Smoke Other RT', mode: 'editing', lastActiveAt: new Date().toISOString() }
}));
const upsert = await waitFor(
  b.messages,
  (m) => m.type === 'presence:upsert' && m.presence?.uid === otherUid,
  'presence broadcast to second client'
);
if (upsert.presence.displayName !== 'Smoke Other RT') throw new Error(`presence displayName mismatch: ${JSON.stringify(upsert)}`);
console.log('PASS: realtime presence broadcast reaches second client');

const res = await fetch(`${base}/api/workspaces/${encodeURIComponent(wsId)}/activity`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', cookie },
  body: JSON.stringify({ action: 'workflow_updated', targetName: 'RT Target' })
});
if (!res.ok) throw new Error(`activity POST failed HTTP ${res.status}`);
await waitFor(
  b.messages,
  (m) => m.type === 'activity' && m.activity?.targetName === 'RT Target',
  'activity broadcast to second client'
);
console.log('PASS: realtime activity broadcast reaches second client');

a.ws.close();
b.ws.close();
process.exit(0);
EOF

RT_BASE="$BASE" RT_WS_ID="$COLLAB_WS_ID" RT_TICKET_A="$TICKET_MEMBER" RT_TICKET_B="$TICKET_OWNER" RT_OTHER_UID="$OTHER_UID" RT_COOKIE="$OTHER_COOKIE" \
  timeout 30 bun run "$WORK_DIR"/realtime-check.ts || fail "realtime websocket presence/activity broadcast"
PASS=$((PASS + 1)); echo "PASS: realtime websocket presence and activity broadcast"

CODE=$(curl -s -o /dev/null -w '%{http_code}' -b "$JAR" -X DELETE "${BASE}/api/workspaces/${COLLAB_WS_ID}")
expect_status "delete collab workspace" 200 "$CODE"

CODE=$(curl -s -o /dev/null -w '%{http_code}' -b "$JAR" -X DELETE "${BASE}/api/workspaces/${WS_ID}")
expect_status "delete workspace" 200 "$CODE"

HDRS=$(curl -s -i -X OPTIONS "${BASE}/api/credits/balance" -H 'Origin: http://localhost:3000' -H 'Access-Control-Request-Method: GET' | tr -d '\r')
echo "$HDRS" | grep -qi 'access-control-allow-origin: http://localhost:3000' || fail "CORS origin missing"
echo "$HDRS" | grep -qi 'access-control-allow-credentials: true' || fail "CORS credentials header missing"
PASS=$((PASS + 1)); echo "PASS: CORS credentials for web origin"

BODY=$(curl -s "${BASE}/nope")
echo "$BODY" | jq -e '.ok == false' >/dev/null 2>&1 || fail "unknown path must return JSON ok:false got ${BODY}"
PASS=$((PASS + 1)); echo "PASS: unknown path returns JSON"

echo "ALL PASS (${PASS} checks)"
