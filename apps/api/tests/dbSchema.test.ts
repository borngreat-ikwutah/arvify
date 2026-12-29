import test from 'node:test';
import assert from 'node:assert/strict';
import { getTableColumns } from 'drizzle-orm';
import {
  creditTransactions,
  listings,
  runs,
  workspaceMembers
} from '@arvify/db/schema';

function enumValuesOf(column: unknown): string[] {
  return (column as { config: { enumValues: string[] } }).config.enumValues;
}

test('credit transaction types match the credits service vocabulary', () => {
  assert.deepEqual(enumValuesOf(getTableColumns(creditTransactions).type), [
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
  assert.deepEqual(enumValuesOf(getTableColumns(runs).status), [
    'queued',
    'running',
    'success',
    'error'
  ]);
});

test('listing categories match the PRD marketplace taxonomy', () => {
  assert.deepEqual(enumValuesOf(getTableColumns(listings).category), [
    'notifications',
    'lead_capture',
    'customer_support',
    'content',
    'email',
    'other'
  ]);
});

test('workspace roles match the firestore rules role model', () => {
  assert.deepEqual(enumValuesOf(getTableColumns(workspaceMembers).role), [
    'owner',
    'maintainer',
    'write',
    'read'
  ]);
});
