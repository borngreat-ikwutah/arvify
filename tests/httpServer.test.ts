import test from 'node:test';
import assert from 'node:assert/strict';
import { isBlockedUrl } from '../src/server/http.server';

const blockedUrls = [
  // localhost (incl. subdomains and trailing dot)
  'http://localhost/admin',
  'https://LOCALHOST./',
  'http://api.localhost:8080/health',
  // loopback / unspecified / this-host
  'http://127.0.0.1/',
  'http://127.5.0.1/',
  'http://0.0.0.0/',
  'http://0.1.2.3/',
  // WHATWG URL normalizes these to 127.0.0.1
  'http://2130706433/',
  'http://0x7f000001/',
  // private ranges
  'http://10.0.0.5/',
  'http://10.255.255.255/',
  'http://172.16.0.1/',
  'http://172.31.255.255/',
  'http://192.168.1.1/',
  // link-local + cloud metadata (existing block, specific reason)
  'http://169.254.169.254/latest/meta-data/',
  'http://169.254.1.1/',
  'http://metadata.google.internal/',
  // CGNAT
  'http://100.64.0.1/',
  'http://100.127.255.255/',
  // IPv6 loopback / unspecified / link-local / unique-local / v4-mapped
  'http://[::1]/',
  'http://[::]/',
  'http://[fe80::1]/',
  'http://[febf:ffff::1]/',
  'http://[fc00::1]/',
  'http://[fd00::1]/',
  'http://[::ffff:127.0.0.1]/',
  // protocol + malformed
  'ftp://example.com/',
  'file:///etc/passwd',
  'not a url'
];

test('isBlockedUrl blocks localhost, private, loopback, link-local, CGNAT, and IPv6-internal hosts', () => {
  for (const url of blockedUrls) {
    const result = isBlockedUrl(url);
    assert.equal(result.blocked, true, `expected blocked: ${url}`);
    assert.ok(result.reason && result.reason.length > 0, `expected reason: ${url}`);
  }
});

test('isBlockedUrl keeps the cloud-metadata reason for metadata endpoints', () => {
  assert.equal(
    isBlockedUrl('http://169.254.169.254/latest/meta-data/').reason,
    'Access to cloud instance metadata is prohibited.'
  );
  assert.equal(
    isBlockedUrl('http://metadata.google.internal/').reason,
    'Access to cloud instance metadata is prohibited.'
  );
});

const allowedUrls = [
  'https://example.com/',
  'https://api.example.com/path?q=1',
  'http://8.8.8.8/',
  // just outside each blocked range
  'http://9.0.0.1/',
  'http://11.0.0.1/',
  'http://172.15.0.1/',
  'http://172.32.0.1/',
  'http://192.167.0.1/',
  'http://169.253.0.1/',
  'http://100.63.0.1/',
  'http://100.128.0.1/',
  'http://126.0.0.1/',
  'http://[2606:4700:4700::1111]/',
  'http://[fe7f::1]/',
  'http://[fec0::1]/',
  'http://[fbff::1]/',
  // public IPv4-mapped address
  'http://[::ffff:8.8.8.8]/',
  // names that merely contain "localhost" are not localhost
  'https://localhost.example.com/'
];

test('isBlockedUrl allows public hosts and addresses just outside blocked ranges', () => {
  for (const url of allowedUrls) {
    assert.deepEqual(isBlockedUrl(url), { blocked: false }, `expected allowed: ${url}`);
  }
});
