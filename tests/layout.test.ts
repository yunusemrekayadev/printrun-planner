import assert from 'node:assert/strict';
import { test } from 'node:test';
import { choiceIsValid, initialJob, methods, planLayouts, stockLabel, validateJob } from '../src/domain/layout.ts';

test('compares the default yields and accounts for the partially filled last sheet', () => {
  const plan = planLayouts(initialJob);
  assert.equal(plan.best, 'rotated');
  assert.deepEqual(methods.map((method) => plan.layouts[method].pieces), [4, 6, 6]);
  const chosen = plan.layouts[plan.best];
  assert.equal(chosen.sheets, 42);
  assert.equal(chosen.extraPieces, 2);
  assert.ok(Math.abs((chosen.fullSheetWaste ?? 0) - .3525) < 1e-10);
  assert.ok((chosen.runWaste ?? 0) > (chosen.fullSheetWaste ?? 0));
  assert.equal(stockLabel(initialJob), 'SRA3');
  assert.equal(stockLabel({ ...initialJob, stockWidth: 319 }), 'Custom stock');
});

test('finds a better mixed-row plan and keeps both bands inside the printable stock', () => {
  const job = { ...initialJob, stockWidth: 235, stockHeight: 280 };
  const plan = planLayouts(job);
  assert.equal(plan.best, 'mixed');
  assert.deepEqual(methods.map((method) => plan.layouts[method].pieces), [2, 2, 3]);
  const bands = plan.layouts.mixed.bands;
  assert.equal(bands[0].orientation, 'upright');
  assert.equal(bands[1].orientation, 'rotated');
  assert.equal(bands[1].y - bands[0].y - bands[0].height, job.gutter);
  for (const band of bands) {
    const width = band.columns * (band.width + job.gutter) - job.gutter;
    const height = band.rows * (band.height + job.gutter) - job.gutter;
    assert.ok(band.x >= job.margin && band.y >= job.margin);
    assert.ok(band.x + width <= job.stockWidth - job.margin);
    assert.ok(band.y + height <= job.stockHeight - job.margin);
  }
});

test('includes exact decimal fits and excludes a layout short by one hundredth of a millimeter', () => {
  const job = { ...initialJob, stockWidth: 149.15, stockHeight: 100, trimWidth: 69.47, trimHeight: 30,
    bleed: .75, gutter: 1.21, margin: 3 };
  assert.equal(planLayouts(job).layouts.upright.bands[0].columns, 2);
  assert.equal(planLayouts({ ...job, stockWidth: 149.14 }).layouts.upright.bands[0].columns, 1);
});

test('returns no feasible run for oversized trim and breaks equivalent-square ties deterministically', () => {
  const blocked = planLayouts({ ...initialJob, trimWidth: 450, trimHeight: 450 });
  assert.equal(blocked.best, 'upright');
  assert.equal(blocked.layouts.upright.pieces, 0);
  assert.equal(blocked.layouts.upright.sheets, null);
  assert.equal(blocked.layouts.upright.runWaste, null);
  assert.equal(planLayouts({ ...initialJob, trimWidth: 70, trimHeight: 70 }).best, 'upright');
});

test('normalizes text and rejects invalid values before they reach the engine', () => {
  assert.deepEqual(validateJob({ ...initialJob, name: '  Sample order  ' }),
    { ok: true, job: { ...initialJob, name: 'Sample order' } });
  for (const value of [null, { ...initialJob, name: 'hi\nthere' }, { ...initialJob, name: 'a'.repeat(81) }]) {
    assert.match(JSON.stringify(validateJob(value)), /"field":"name"/);
  }
  for (const [field, value] of [
    ['quantity', 1.5], ['bleed', -1], ['margin', 201], ['trimWidth', undefined],
    ['trimHeight', NaN], ['stockWidth', '320'], ['stockHeight', 2001], ['gutter', .123],
  ]) {
    const result = validateJob({ ...initialJob, [String(field)]: value });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.field, field);
  }
  assert.equal(choiceIsValid('best'), true);
  assert.equal(choiceIsValid('mixed'), true);
  assert.equal(choiceIsValid('landscape'), false);
});
