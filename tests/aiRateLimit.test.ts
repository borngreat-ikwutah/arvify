import test from 'node:test';
import assert from 'node:assert/strict';
import { isAiRateLimited } from '../src/server/gemini.server';

function requestWithIp(ip: string): Request {
  return new Request('http://localhost/api/copilot/chat', {
    headers: { 'x-forwarded-for': ip },
  });
}

test('uid bucket limits per user regardless of IP', () => {
  const uid = `u_${Date.now()}_${Math.random()}`;
  for (let i = 0; i < 30; i++) {
    assert.equal(isAiRateLimited(requestWithIp('198.51.100.1'), uid), false, `request ${i + 1}`);
  }
  // 31st from a different IP is still the same user's bucket.
  assert.equal(isAiRateLimited(requestWithIp('198.51.100.2'), uid), true);
});

test('different uids on the same IP have independent buckets', () => {
  const uidA = `a_${Date.now()}_${Math.random()}`;
  const uidB = `b_${Date.now()}_${Math.random()}`;
  for (let i = 0; i < 30; i++) {
    assert.equal(isAiRateLimited(requestWithIp('198.51.100.9'), uidA), false);
  }
  assert.equal(isAiRateLimited(requestWithIp('198.51.100.9'), uidA), true);
  assert.equal(isAiRateLimited(requestWithIp('198.51.100.9'), uidB), false);
});

test('falls back to the IP bucket when no uid is given', () => {
  const ip = `198.51.101.${Math.floor(Math.random() * 200) + 1}_${Date.now()}`;
  for (let i = 0; i < 30; i++) {
    assert.equal(isAiRateLimited(requestWithIp(ip)), false, `request ${i + 1}`);
  }
  assert.equal(isAiRateLimited(requestWithIp(ip)), true);
});
