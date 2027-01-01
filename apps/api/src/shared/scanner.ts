/**
 * Server-side pure secret & internal-target scanner and redactor.
 * Pure functions only — zero network calls and zero logging of scanned content.
 */

export interface Finding {
  file?: string;
  path: string; // JSON path (e.g. "nodes[0].parameters.apiKey") or "line N"
  type: string;
  severity: 'high' | 'medium';
  preview: string;
}

export interface SecretPatternRule {
  type: string;
  severity: 'high' | 'medium';
  regex: RegExp;
}

const SENSITIVE_KEY_REGEX = /key|token|secret|password|passwd|pwd|credential|authorization|bearer/i;

/**
 * Single extensible registry of secret & internal-network detection patterns.
 */
export const SECRET_PATTERNS: SecretPatternRule[] = [
  // Known secret & credential formats
  {
    type: 'AWS Access Key',
    severity: 'high',
    regex: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g
  },
  {
    type: 'Google API Key',
    severity: 'high',
    regex: /\bAIza[0-9A-Za-z\-_]{35}\b/g
  },
  {
    type: 'GitHub Token',
    severity: 'high',
    regex: /\b(?:ghp_[A-Za-z0-9]{30,}|gho_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{22,})\b/g
  },
  {
    type: 'Slack Token',
    severity: 'high',
    regex: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/g
  },
  {
    type: 'Stripe Live Key',
    severity: 'high',
    regex: /\b(?:sk|rk)_live_[0-9A-Za-z]{16,}\b/g
  },
  {
    type: 'Stripe Test Key',
    severity: 'high',
    regex: /\bsk_test_[0-9A-Za-z]{16,}\b/g
  },
  {
    type: 'Anthropic API Key',
    severity: 'high',
    regex: /\bsk-ant-[A-Za-z0-9_-]{16,}\b/g
  },
  {
    type: 'PEM Private Key',
    severity: 'high',
    regex: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----[\s\S]*?(?:-----END (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----|$)/g
  },
  {
    type: 'JWT Token',
    severity: 'high',
    regex: /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g
  },
  {
    type: 'Webhook URL',
    severity: 'high',
    regex: /https:\/\/(?:hooks\.slack\.com\/services\/[A-Za-z0-9/_-]+|discord(?:app)?\.com\/api\/webhooks\/\d+\/[A-Za-z0-9_-]+)/g
  },
  {
    type: 'Bearer Token',
    severity: 'high',
    regex: /\bBearer\s+(?!\[REDACTED\])(?!=\{\{)(?!\{\{)(?!\$)[A-Za-z0-9\-._~+/]{12,}=*/gi
  },
  // Cloud metadata targets
  {
    type: 'Cloud Metadata Endpoint',
    severity: 'high',
    regex: /(?:https?:\/\/)?(?:169\.254\.169\.254|169\.254\.170\.2|100\.100\.100\.200|metadata\.google\.internal)(?::\d+)?\b/gi
  },
  // Private / internal network targets
  {
    type: 'Private IP (10.x)',
    severity: 'medium',
    regex: /(?:https?:\/\/)?\b10\.(?:\d{1,3}\.){2}\d{1,3}(?::\d+)?\b/g
  },
  {
    type: 'Private IP (172.16-31.x)',
    severity: 'medium',
    regex: /(?:https?:\/\/)?\b172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}(?::\d+)?\b/g
  },
  {
    type: 'Private IP (192.168.x)',
    severity: 'medium',
    regex: /(?:https?:\/\/)?\b192\.168\.\d{1,3}\.\d{1,3}(?::\d+)?\b/g
  },
  {
    type: 'Loopback IP (127.0.0.1)',
    severity: 'medium',
    regex: /(?:https?:\/\/)?\b127\.0\.0\.1(?::\d+)?\b/g
  },
  {
    type: 'Localhost Target',
    severity: 'medium',
    regex: /(?:https?:\/\/)?\blocalhost(?::\d+)?\b/gi
  },
  {
    type: 'Internal Hostname (*.internal)',
    severity: 'medium',
    regex: /(?:https?:\/\/)?(?:[a-zA-Z0-9-]+\.)+internal(?::\d+)?\b/gi
  }
];

function maskPreview(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '***';
  return `${trimmed.slice(0, 3)}***`;
}

function isExpressionOrSafePlaceholder(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed === '[REDACTED]' || trimmed === '[REDACTED_SECRET]') return true;
  return trimmed.startsWith('={{') || trimmed.startsWith('{{') || trimmed.startsWith('$');
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function tryParseJson(content: string): { ok: true; value: unknown } | { ok: false } {
  const trimmed = content.trim();
  if (!trimmed || (!trimmed.startsWith('{') && !trimmed.startsWith('['))) {
    return { ok: false };
  }
  try {
    return { ok: true, value: JSON.parse(content) };
  } catch {
    return { ok: false };
  }
}

function matchPatternsInString(text: string): Array<{ type: string; severity: 'high' | 'medium'; match: string }> {
  const results: Array<{ type: string; severity: 'high' | 'medium'; match: string }> = [];
  for (const rule of SECRET_PATTERNS) {
    const rx = new RegExp(rule.regex.source, rule.regex.flags);
    let m: RegExpExecArray | null;
    while ((m = rx.exec(text)) !== null) {
      if (m[0]) {
        results.push({
          type: rule.type,
          severity: rule.severity,
          match: m[0]
        });
      }
      if (m.index === rx.lastIndex) {
        rx.lastIndex++;
      }
    }
  }
  return results;
}

/**
 * Parse a YAML/properties-style `key: value` or `key=value` line for the
 * text-scan sensitive-key heuristic. Surrounding quotes on the value are
 * stripped; returns null when the line is not a key-value pair.
 */
function parseKeyValueLine(line: string): { key: string; value: string } | null {
  const m = line.match(/^\s*["']?([A-Za-z0-9_.-]+)["']?\s*[:=]\s*(.*)$/);
  if (!m) return null;
  const key = m[1];
  const rawValue = m[2];
  if (!key || rawValue === undefined) return null;
  let value = rawValue.trim();
  if (
    (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
    (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
  ) {
    value = value.slice(1, -1);
  }
  return { key, value };
}

function scanJsonNode(
  node: unknown,
  currentPath: string,
  currentKey: string | null,
  findings: Finding[],
  filePath?: string
): void {
  if (Array.isArray(node)) {
    node.forEach((item, idx) => {
      const nextPath = currentPath ? `${currentPath}[${idx}]` : `[${idx}]`;
      // Keep currentKey so {"token": [...]} arrays still hit the sensitive-key rule.
      scanJsonNode(item, nextPath, currentKey, findings, filePath);
    });
    return;
  }

  if (isPlainObject(node)) {
    for (const [key, val] of Object.entries(node)) {
      const nextPath = currentPath ? `${currentPath}.${key}` : key;
      scanJsonNode(val, nextPath, key, findings, filePath);
    }
    return;
  }

  // Coerce numeric/boolean leaves to string so e.g. {"password": 12345678}
  // hits the sensitive-key rule instead of slipping through unscanned.
  const leafText =
    typeof node === 'string' || typeof node === 'number' || typeof node === 'boolean'
      ? String(node)
      : null;
  if (leafText !== null) {
    if (typeof node === 'string' && isExpressionOrSafePlaceholder(node)) {
      return;
    }

    const patternMatches = matchPatternsInString(leafText);
    for (const pm of patternMatches) {
      findings.push({
        ...(filePath ? { file: filePath } : {}),
        path: currentPath || 'root',
        type: pm.type,
        severity: pm.severity,
        preview: maskPreview(pm.match)
      });
    }

    // If the key itself indicates a sensitive credential and no high-severity format already matched on this leaf
    if (
      currentKey &&
      SENSITIVE_KEY_REGEX.test(currentKey) &&
      !patternMatches.some((pm) => pm.severity === 'high')
    ) {
      findings.push({
        ...(filePath ? { file: filePath } : {}),
        path: currentPath || currentKey,
        type: `Sensitive Field (${currentKey})`,
        severity: 'high',
        preview: maskPreview(leafText)
      });
    }
  }
}

export function scanContent(content: string, filePath?: string): Finding[] {
  if (!content || !content.trim()) return [];

  const findings: Finding[] = [];
  const parsed = tryParseJson(content);

  if (parsed.ok) {
    scanJsonNode(parsed.value, '', null, findings, filePath);
    return findings;
  }

  // Non-JSON text scan: track multi-line PEM blocks first, then line-by-line matches
  const lines = content.split(/\r?\n/);
  const pemLinesCovered = new Set<number>();

  // Check multi-line PEM private key blocks against full content
  const pemRule = SECRET_PATTERNS.find((r) => r.type === 'PEM Private Key');
  if (pemRule) {
    const rx = new RegExp(pemRule.regex.source, pemRule.regex.flags);
    let m: RegExpExecArray | null;
    while ((m = rx.exec(content)) !== null) {
      const startLine = content.slice(0, m.index).split(/\r?\n/).length;
      const lineSpan = m[0].split(/\r?\n/).length;
      for (let ln = startLine; ln < startLine + lineSpan; ln++) {
        pemLinesCovered.add(ln);
      }
      findings.push({
        ...(filePath ? { file: filePath } : {}),
        path: `line ${startLine}`,
        type: pemRule.type,
        severity: pemRule.severity,
        preview: maskPreview(m[0])
      });
      if (m.index === rx.lastIndex) rx.lastIndex++;
    }
  }

  lines.forEach((line, idx) => {
    const lineNum = idx + 1;
    if (pemLinesCovered.has(lineNum)) return;

    let lineHasHighPattern = false;
    for (const rule of SECRET_PATTERNS) {
      if (rule.type === 'PEM Private Key') continue;
      const rx = new RegExp(rule.regex.source, rule.regex.flags);
      let m: RegExpExecArray | null;
      while ((m = rx.exec(line)) !== null) {
        if (m[0]) {
          if (rule.severity === 'high') lineHasHighPattern = true;
          findings.push({
            ...(filePath ? { file: filePath } : {}),
            path: `line ${lineNum}`,
            type: rule.type,
            severity: rule.severity,
            preview: maskPreview(m[0])
          });
        }
        if (m.index === rx.lastIndex) rx.lastIndex++;
      }
    }

    // YAML/properties heuristic: a sensitive key name with a non-placeholder
    // value is a finding even when the value matches no known format —
    // unless a high-severity pattern already reported this line.
    const kv = parseKeyValueLine(line);
    if (
      kv &&
      !lineHasHighPattern &&
      kv.value &&
      !isExpressionOrSafePlaceholder(kv.value) &&
      SENSITIVE_KEY_REGEX.test(kv.key)
    ) {
      findings.push({
        ...(filePath ? { file: filePath } : {}),
        path: `line ${lineNum}`,
        type: `Sensitive Field (${kv.key})`,
        severity: 'high',
        preview: maskPreview(kv.value)
      });
    }
  });

  return findings;
}

function redactPatternsInString(text: string): { text: string; count: number } {
  let out = text;
  let count = 0;

  for (const rule of SECRET_PATTERNS) {
    const rx = new RegExp(rule.regex.source, rule.regex.flags);
    out = out.replace(rx, () => {
      count++;
      return '[REDACTED]';
    });
  }

  return { text: out, count };
}

function redactJsonNode(
  node: unknown,
  currentKey: string | null,
  counter: { count: number }
): unknown {
  if (Array.isArray(node)) {
    return node.map((item) => redactJsonNode(item, currentKey, counter));
  }

  if (isPlainObject(node)) {
    const next: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(node)) {
      next[key] = redactJsonNode(val, key, counter);
    }
    return next;
  }

  if (typeof node === 'string') {
    if (isExpressionOrSafePlaceholder(node)) {
      return node;
    }

    if (currentKey && SENSITIVE_KEY_REGEX.test(currentKey)) {
      counter.count++;
      return '[REDACTED]';
    }

    const { text, count } = redactPatternsInString(node);
    counter.count += count;
    return text;
  }

  if (
    (typeof node === 'number' || typeof node === 'boolean') &&
    currentKey &&
    SENSITIVE_KEY_REGEX.test(currentKey)
  ) {
    counter.count++;
    return '[REDACTED]';
  }

  return node;
}

export function redactContent(content: string): { content: string; redactions: number } {
  if (!content) return { content: '', redactions: 0 };

  const parsed = tryParseJson(content);
  if (parsed.ok) {
    const counter = { count: 0 };
    const redactedTree = redactJsonNode(parsed.value, null, counter);
    return {
      content: counter.count > 0 ? JSON.stringify(redactedTree, null, 2) : content,
      redactions: counter.count
    };
  }

  const { text, count } = redactPatternsInString(content);
  let redactions = count;
  // Mirror the scan heuristic: redact the value of sensitive `key: value`
  // lines that no known pattern caught. Pattern-redacted values now read
  // [REDACTED] and are skipped as safe placeholders, so nothing double-counts.
  const redactedText = text
    .split(/\r?\n/)
    .map((line) => {
      const kv = parseKeyValueLine(line);
      if (
        !kv ||
        !kv.value ||
        isExpressionOrSafePlaceholder(kv.value) ||
        !SENSITIVE_KEY_REGEX.test(kv.key)
      ) {
        return line;
      }
      const prefix = line.match(/^\s*["']?[A-Za-z0-9_.-]+["']?\s*[:=]\s*/)?.[0];
      if (!prefix) return line;
      redactions++;
      return `${prefix}[REDACTED]`;
    })
    .join('\n');
  return {
    content: redactedText,
    redactions
  };
}

/*
 * ============================================================================
 * Verification Test Strings (3 Flagged, 2 Clean)
 * ============================================================================
 *
 * 1) MUST BE FLAGGED (high - Google API Key):
 *    "const key = 'AIzaSyD4x9TestGoogleApiKey1234567890abc';"
 *    -> Finding: { path: "line 1", type: "Google API Key", severity: "high", preview: "AIz***" }
 *
 * 2) MUST BE FLAGGED (high + medium - Sensitive JSON Key & Private IP):
 *    '{"nodes":[{"parameters":{"apiKey":"sk_live_REDACTED","url":"http://192.168.1.50:5678/hook"}}]}'
 *    -> Findings: Stripe Live Key at "nodes[0].parameters.apiKey" (high, "sk_***") & Private IP (192.168.x) at "nodes[0].parameters.url" (medium, "htt***")
 *
 * 3) MUST BE FLAGGED (high - Bearer & GitHub Token):
 *    "Authorization: Bearer ghp_ABCDEFGHIJKLMNOPQRSTUVWXYZ123456"
 *    -> Findings: GitHub Token / Bearer Token at "line 1" (high)
 *
 * 4) MUST NOT BE FLAGGED (n8n / template expressions):
 *    '{"nodes":[{"parameters":{"token":"={{ $json.token }}","endpoint":"{{$env.PUBLIC_URL}}"}}]}'
 *    -> []
 *
 * 5) MUST NOT BE FLAGGED (empty value, $ variable ref, redacted placeholder):
 *    '{"nodes":[{"parameters":{"apiKey":"","secretRef":"$VAULT_SECRET","bearer":"[REDACTED]"}}]}'
 *    -> []
 */
