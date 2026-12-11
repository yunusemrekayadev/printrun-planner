import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCsv, csvCell, csvFilename } from '../src/domain/csv.ts';
import { initialJob, planLayouts } from '../src/domain/layout.ts';

test('quotes values and neutralizes spreadsheet formulas in user-supplied names', () => {
  assert.equal(csvCell('Postcard, "blue"'), '"Postcard, ""blue"""');
  assert.equal(csvCell(' +2+2'), '"\' +2+2"');
  assert.equal(csvCell('=1+1'), '"\'=1+1"');
  assert.equal(csvCell(42), '"42"');
  assert.equal(csvFilename('  Café Flyer / 25  '), 'printrun-cafe-flyer-25.csv');
  assert.equal(csvFilename('★'), 'printrun-layout.csv');
});

test('exports a row for each layout, identifies the selected one, and leaves unavailable results empty', () => {
  const report = createCsv(initialJob, planLayouts(initialJob), 'rotated');
  const rows = report.trimEnd().split('\r\n');
  assert.equal(rows.length, 4);
  assert.match(rows[0], /"Full-sheet trim waste \(%\)"/);
  assert.match(rows[2], /^"Postcard run","rotated","Yes"/);
  assert.match(rows[2], /"6","42","2","35.25","35.76"$/);
  const oversized = { ...initialJob, trimWidth: 500 };
  assert.match(createCsv(oversized, planLayouts(oversized), 'upright').split('\r\n')[1], /"0","","0","",""$/);
});
