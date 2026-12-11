import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('shows the best sheet and updates metrics when an orientation changes', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#metric-pieces')).toHaveText('6');
  await expect(page.locator('#metric-sheets')).toHaveText('42');
  await expect(page.getByRole('img', { name: '320 by 450 millimeter sheet with 6 pieces' })).toBeVisible();
  await page.getByRole('button', { name: /^Upright/ }).click();
  await expect(page.locator('#metric-pieces')).toHaveText('4');
  await expect(page.locator('#metric-sheets')).toHaveText('63');
  await page.getByRole('button', { name: 'Best fit', exact: true }).click();
  await expect(page.locator('#metric-pieces')).toHaveText('6');
  await page.getByRole('checkbox', { name: 'Show bleed' }).press('Space');
  await expect(page.getByRole('checkbox', { name: 'Show bleed' })).not.toBeChecked();
  await expect(page.locator('#bleed-legend')).toBeHidden();
});

test('updates editable stock dimensions and gives feedback for invalid and infeasible input', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Paper stock').selectOption('a4');
  await expect(page.getByLabel('Stock width')).toHaveValue('210');
  await page.getByLabel('Stock width').fill('209.5');
  await expect(page.getByLabel('Paper stock')).toHaveValue('custom');
  await page.getByLabel('Run quantity').fill('0');
  await expect(page.getByRole('alert')).toContainText('Run quantity must be');
  await expect(page.getByLabel('Run quantity')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByRole('button', { name: 'Save draft' })).toBeDisabled();
  await page.getByLabel('Run quantity').fill('250');
  await page.getByLabel('Trim width').fill('500');
  await expect(page.getByText('No pieces fit in this orientation.', { exact: false })).toBeVisible();
  await expect(page.locator('#metric-sheets')).toHaveText('—');
});

test('launches on cached assets and reopens an IndexedDB draft while offline', async ({ page, context }) => {
  await page.goto('/');
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await page.getByLabel('Job name').fill('Offline postcards');
  await page.getByLabel('Run quantity').fill('150');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByText('Saved on this device', { exact: true })).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Print layout planner' })).toBeVisible();
  await page.getByRole('button', { name: /^Drafts/ }).click();
  await page.getByRole('button', { name: 'Open Offline postcards' }).click();
  await expect(page.getByLabel('Job name')).toHaveValue('Offline postcards');
  await expect(page.locator('#metric-sheets')).toHaveText('25');
});

test('exports all comparison rows as CSV', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Job name').fill('Spring postcards');
  const [download] = await Promise.all([
    page.waitForEvent('download'), page.getByRole('button', { name: 'Export CSV' }).click(),
  ]);
  assert.equal(download.suggestedFilename(), 'printrun-spring-postcards.csv');
  const path = await download.path();
  assert.ok(path);
  const contents = await readFile(path, 'utf8');
  assert.match(contents, /"Spring postcards","rotated","Yes"/);
  assert.equal(contents.trimEnd().split('\r\n').length, 4);
});

test('supports narrow screens and scans the workspace and draft dialog for accessibility', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
  for (const width of [320, 390, 540, 768, 960, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const scan = () => new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect((await scan()).violations).toEqual([]);
  await page.getByRole('button', { name: /^Drafts/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect((await scan()).violations).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: /^Drafts/ })).toBeFocused();
});

test('follows the system color scheme and remembers the theme toggle', async ({ browser }) => {
  const context = await browser.newContext({ colorScheme: 'dark' });
  const page = await context.newPage();
  try {
    await page.goto('/');
    const root = page.locator('html');
    await expect(root).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('#metric-pieces')).toHaveText('6');
    const dark = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(dark.violations).toEqual([]);
    await page.getByRole('button', { name: 'Switch to light theme' }).click();
    await expect(root).toHaveAttribute('data-theme', 'light');
    await page.reload();
    await expect(root).toHaveAttribute('data-theme', 'light');
    await expect(page.getByRole('button', { name: 'Switch to dark theme' })).toBeVisible();
  } finally { await context.close(); }
});
