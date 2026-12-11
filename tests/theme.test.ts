import assert from 'node:assert/strict';
import { test } from 'node:test';
import { oppositeTheme, readTheme, resolveTheme } from '../src/domain/theme.ts';

test('follows the system theme until a valid choice is stored', () => {
  assert.equal(resolveTheme(null, true), 'dark');
  assert.equal(resolveTheme(undefined, false), 'light');
  assert.equal(resolveTheme('light', true), 'light');
  assert.equal(resolveTheme('dark', false), 'dark');
  assert.equal(resolveTheme('sepia', false), 'light');
  assert.equal(readTheme('sepia'), null);
});

test('toggles between light and dark', () => {
  assert.equal(oppositeTheme('light'), 'dark');
  assert.equal(oppositeTheme('dark'), 'light');
});
