import test from 'node:test';
import assert from 'node:assert/strict';
import {
  creditTransactionTypeEnum,
  listingCategoryEnum,
  runStatusEnum,
  workspaceRoleEnum
} from '../src/server/db/schema';

test('credit transaction types match the credits service vocabulary', () => {
  assert.deepEqual(creditTransactionTypeEnum.enumValues, [
    'usage',
    'refund',
    'bonus',
    'daily_refill',
    'purchase',
    'marketplace_sale',
    'marketplace_purchase'
  ]);
});

test('run statuses cover the executor lifecycle', () => {
  assert.deepEqual(runStatusEnum.enumValues, ['queued', 'running', 'success', 'error']);
});

test('listing categories match the PRD marketplace taxonomy', () => {
  assert.deepEqual(listingCategoryEnum.enumValues, [
    'notifications',
    'lead_capture',
    'customer_support',
    'content',
    'email',
    'other'
  ]);
});

test('workspace roles match the firestore rules role model', () => {
  assert.deepEqual(workspaceRoleEnum.enumValues, [
    'owner',
    'maintainer',
    'write',
    'read'
  ]);
});
