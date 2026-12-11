import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const directory = new URL('../docs/screenshots/', import.meta.url);
await mkdir(directory, { recursive: true });
const base = process.env.PRINTRUN_PREVIEW_URL ?? 'http://127.0.0.1:4181';
const browser = await chromium.launch();
const save = (page, name) => page.screenshot({ path: fileURLToPath(new URL(name + '.png', directory)) });
try {
  const desktop = await browser.newPage({ viewport: { width: 1440, height: 1050 }, deviceScaleFactor: 1 });
  await desktop.goto(base + '/', { waitUntil: 'networkidle' });
  await desktop.getByRole('img', { name: /millimeter sheet/ }).waitFor();
  await save(desktop, 'planner-desktop');
  await desktop.getByRole('button', { name: 'Save draft' }).click();
  await desktop.getByText('Saved on this device', { exact: true }).waitFor();
  await desktop.getByRole('button', { name: /^Drafts/ }).click();
  await desktop.getByRole('button', { name: 'Open Postcard run' }).waitFor();
  await desktop.getByRole('dialog').screenshot({ path: fileURLToPath(new URL('saved-drafts.png', directory)) });

  const mobile = await browser.newPage({ viewport: { width: 390, height: 930 }, deviceScaleFactor: 1, isMobile: true });
  await mobile.goto(base + '/', { waitUntil: 'networkidle' });
  await mobile.getByRole('link', { name: 'View sheet' }).click();
  await mobile.getByRole('img', { name: /millimeter sheet/ }).waitFor();
  await mobile.locator('.results').screenshot({ path: fileURLToPath(new URL('preview-mobile.png', directory)) });

  const dark = await browser.newPage({ viewport: { width: 1440, height: 1050 }, deviceScaleFactor: 1, colorScheme: 'dark' });
  await dark.goto(base + '/', { waitUntil: 'networkidle' });
  await dark.getByRole('img', { name: /millimeter sheet/ }).waitFor();
  await save(dark, 'planner-dark');

  const darkMobile = await browser.newPage({ viewport: { width: 390, height: 930 }, deviceScaleFactor: 1, isMobile: true, colorScheme: 'dark' });
  await darkMobile.goto(base + '/', { waitUntil: 'networkidle' });
  await darkMobile.getByRole('img', { name: /millimeter sheet/ }).waitFor();
  await save(darkMobile, 'planner-mobile-dark');
} finally {
  await browser.close();
}
