import test from 'node:test';
import assert from 'node:assert/strict';
import { scanContent, redactContent } from '../src/server/secretScanner';

test('flags private IPs in non-JSON text with range boundaries', () => {
  const flagged = scanContent('call http://192.168.1.50:5678/hook');
  assert.equal(flagged.length, 1);
  assert.equal(flagged[0].type, 'Private IP (192.168.x)');
  assert.equal(flagged[0].severity, 'medium');
  assert.equal(flagged[0].path, 'line 1');

  assert.ok(scanContent('http://172.20.0.1/x').some((f) => f.type === 'Private IP (172.16-31.x)'));
  assert.deepEqual(scanContent('http://172.32.0.1/x'), []);
  assert.deepEqual(scanContent('http://172.15.0.1/x'), []);
});

test('does not flag template/variable placeholders or redaction markers', () => {
  const payload = JSON.stringify({
    nodes: [
      {
        parameters: {
          token: '={{ $json.token }}',
          endpoint: '{{$env.PUBLIC_URL}}',
          apiKey: '',
          secretRef: '$VAULT_SECRET',
          bearer: '[REDACTED]'
        }
      }
    ]
  });
  assert.deepEqual(scanContent(payload), []);
  assert.deepEqual(scanContent('Bearer {{$env.TOKEN}}'), []);
  assert.deepEqual(scanContent('Bearer $TOKEN'), []);
});

test('flags a real bearer token but not placeholder lookalikes', () => {
  const findings = scanContent('Bearer abcdefghijklMNOP');
  assert.equal(findings.length, 1);
  assert.equal(findings[0].type, 'Bearer Token');
  assert.equal(findings[0].severity, 'high');
});

test('flags sensitive-key values without a known format and redacts them', () => {
  const content = JSON.stringify({ apiKey: 'not-a-real-format-xyz', note: 'hello' });
  const findings = scanContent(content);
  assert.equal(findings.length, 1);
  assert.equal(findings[0].type, 'Sensitive Field (apiKey)');
  assert.equal(findings[0].severity, 'high');
  assert.equal(findings[0].path, 'apiKey');
  assert.notEqual(findings[0].preview, 'not-a-real-format-xyz');

  const redacted = redactContent(content);
  assert.deepEqual(JSON.parse(redacted.content), { apiKey: '[REDACTED]', note: 'hello' });
  assert.equal(redacted.redactions, 1);
});

test('flags sensitive keys inside arrays (key propagates into array elements)', () => {
  const content = JSON.stringify({ tokens: ['live-value-should-not-leak-123'] });
  const findings = scanContent(content);
  assert.ok(
    findings.some((f) => f.type === 'Sensitive Field (tokens)'),
    `expected sensitive-field finding, got ${JSON.stringify(findings)}`
  );

  const redacted = redactContent(content);
  assert.deepEqual(JSON.parse(redacted.content), { tokens: ['[REDACTED]'] });
});

test('flags a multi-line PEM block exactly once', () => {
  const pem = [
    '-----BEGIN RSA PRIVATE KEY-----',
    'abc123',
    '-----END RSA PRIVATE KEY-----'
  ].join('\n');
  const findings = scanContent(pem);
  const pemFindings = findings.filter((f) => f.type === 'PEM Private Key');
  assert.equal(pemFindings.length, 1);
  assert.equal(pemFindings[0].severity, 'high');
});

test('flags known credential formats and masks previews', () => {
  const aws = scanContent('AKIAIOSFODNN7EXAMPLE');
  assert.equal(aws.length, 1);
  assert.equal(aws[0].type, 'AWS Access Key');
  assert.notEqual(aws[0].preview, 'AKIAIOSFODNN7EXAMPLE');

  const google = scanContent(`AIza${'A'.repeat(35)}`);
  assert.equal(google.length, 1);
  assert.equal(google[0].type, 'Google API Key');

  const redacted = redactContent('plain AKIAIOSFODNN7EXAMPLE end');
  assert.equal(redacted.content, 'plain [REDACTED] end');
  assert.equal(redacted.redactions, 1);
});

test('handles empty and whitespace-only content', () => {
  assert.deepEqual(scanContent(''), []);
  assert.deepEqual(scanContent('   \n  '), []);
  assert.deepEqual(redactContent(''), { content: '', redactions: 0 });
});
