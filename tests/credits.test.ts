import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DAILY_REFILL_TARGET,
  WELCOME_BONUS_AMOUNT,
  computeRefillAmount,
  dailyRefillKey,
  refundIdempotencyKey,
  spendIdempotencyKey,
  utcDateKey,
  welcomeBonusKey,
} from '../src/server/credits/service';
import { isDbConfigured } from '../src/server/db/client';

test('idempotency keys are scoped per user', () => {
  assert.equal(welcomeBonusKey('u1'), 'welcome:u1');
  assert.equal(welcomeBonusKey('u2'), 'welcome:u2');
  assert.notEqual(welcomeBonusKey('u1'), welcomeBonusKey('u2'));
});

test('caller-supplied spend/refund keys are scoped per user and operation', () => {
  assert.equal(spendIdempotencyKey('u1', 'job-1'), 'spend:u1:job-1');
  assert.equal(refundIdempotencyKey('u1', 'job-1'), 'refund:u1:job-1');
  // Same caller key from two users must not collide on the global unique column.
  assert.notEqual(spendIdempotencyKey('u1', 'job-1'), spendIdempotencyKey('u2', 'job-1'));
  assert.notEqual(spendIdempotencyKey('u1', 'job-1'), refundIdempotencyKey('u1', 'job-1'));
  // A caller key mimicking a system key cannot alias it.
  assert.notEqual(spendIdempotencyKey('u1', 'welcome:u2'), welcomeBonusKey('u2'));
});

test('daily refill key uses the UTC calendar day', () => {
  const justAfterMidnightUtc = new Date('2026-01-15T00:30:00.000Z');
  const justBeforeMidnightUtc = new Date('2026-01-15T23:30:00.000Z');
  assert.equal(utcDateKey(justAfterMidnightUtc), '2026-01-15');
  assert.equal(utcDateKey(justBeforeMidnightUtc), '2026-01-15');
  assert.equal(dailyRefillKey('u1', justAfterMidnightUtc), 'refill:u1:2026-01-15');
  assert.equal(
    dailyRefillKey('u1', justBeforeMidnightUtc),
    dailyRefillKey('u1', justAfterMidnightUtc),
  );
  assert.notEqual(
    dailyRefillKey('u1', new Date('2026-01-16T00:00:00.000Z')),
    dailyRefillKey('u1', justAfterMidnightUtc),
  );
});

test('refill tops up to the daily target and never goes negative', () => {
  assert.equal(DAILY_REFILL_TARGET, 50);
  assert.equal(WELCOME_BONUS_AMOUNT, 50);
  assert.equal(computeRefillAmount(50), 0);
  assert.equal(computeRefillAmount(80), 0);
  assert.equal(computeRefillAmount(20), 30);
  assert.equal(computeRefillAmount(0), 50);
  assert.equal(computeRefillAmount(-10), 60);
});

test('db client reports unconfigured state instead of throwing on import', () => {
  // Test env has no DATABASE_URL; importing the module above already proved
  // lazy init does not throw. The predicate must agree with that.
  assert.equal(isDbConfigured(), Boolean(process.env.DATABASE_URL?.trim()));
});
