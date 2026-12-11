import assert from 'node:assert/strict';
import { test } from 'node:test';
import { IDBFactory } from 'fake-indexeddb';
import { draftStore, parseDraft, type Draft } from '../src/data/drafts.ts';
import { initialJob } from '../src/domain/layout.ts';

const first: Draft = { id: 'first', job: initialJob, choice: 'best', updatedAt: 1 };
const second: Draft = { id: 'second', job: { ...initialJob, name: 'Second run' }, choice: 'upright', updatedAt: 2 };

test('creates the schema and keeps, updates, and removes named drafts in separate transactions', async () => {
  const factory = new IDBFactory();
  const drafts = draftStore(factory);
  assert.deepEqual(await drafts.list(), []);
  await drafts.save(first);
  await drafts.save(second);
  const resumed = draftStore(factory);
  assert.deepEqual(await resumed.list(), [second, first]);
  const updated = { ...first, updatedAt: 3 };
  await resumed.save(updated);
  assert.deepEqual(await drafts.list(), [updated, second]);
  await drafts.remove(first.id);
  assert.deepEqual(await resumed.list(), [second]);
});

test('validates persisted drafts and reports unavailable IndexedDB', async () => {
  assert.deepEqual(parseDraft(first), first);
  for (const broken of [null, {}, { ...first, id: '../draft' }, { ...first, choice: 'unknown' },
    { ...first, updatedAt: Infinity }, { ...first, job: { ...initialJob, bleed: -2 } }]) {
    assert.equal(parseDraft(broken), null);
  }
  await assert.rejects(draftStore().list(), /unavailable/);
});
