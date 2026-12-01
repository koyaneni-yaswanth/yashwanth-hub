/**
 * Playwright Edge E2E verification for /scrolltide (Scrolltide 3D + Sylva-Glass).
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      /* waiting */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Preview server did not respond at ${url}`);
}

const PORT = 4179;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const viteBin = path.join(process.cwd(), 'node_modules', 'vite', 'bin', 'vite.js');
const preview = spawn(
  process.execPath,
  [viteBin, 'preview', '--port', String(PORT), '--host', '127.0.0.1'],
  { stdio: 'ignore', shell: false }
);

const errors = [];
let browser;
try {
  await waitForServer(BASE_URL);
  browser = await chromium.launch({
    channel: 'msedge',
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl'],
  });

  // 1. Desktop 1440x900
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await desktop.newPage();
  page.on('pageerror', (err) => errors.push(`desktop pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`desktop console.error: ${msg.text()}`);
  });

  await page.goto(`${BASE_URL}/scrolltide`, { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-testid="scrolltide-root"]', { timeout: 10000 });
  await page.waitForSelector('[data-testid="scrolltide-canvas"]', { timeout: 10000 });

  const chapterCount = await page.locator('[data-testid="scrolltide-root"] section').count();
  assert.equal(chapterCount, 7, 'Scrolltide should render all 7 story chapters');

  const initialPct = await page.textContent('[data-testid="scrolltide-progress-pct"]');
  assert.equal(initialPct?.trim(), '0%', 'initial scroll should be 0%');

  // Scroll down to ~50% and wait for rAF scroll-tide progress update
  await page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight * 0.45);
    window.dispatchEvent(new Event('scroll'));
  });
  await page.waitForFunction(
    () => document.querySelector('[data-testid="scrolltide-progress-pct"]')?.textContent?.trim() !== '0%',
    { timeout: 5000 }
  );
  const scrolledPct = await page.textContent('[data-testid="scrolltide-progress-pct"]');
  assert.notEqual(scrolledPct?.trim(), '0%', 'scroll progress should advance after scrolling');

  // Open Detail Drawer & close with ESC
  await page.click('[data-testid="scrolltide-details-hero"]');
  await page.waitForSelector('[data-testid="scrolltide-detail-drawer"]', { timeout: 5000 });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  const drawerCount = await page.locator('[data-testid="scrolltide-detail-drawer"]').count();
  assert.equal(drawerCount, 0, 'ESC should close detail drawer');

  // Toggle 2D Bento fallback
  await page.click('[data-testid="scrolltide-mode-toggle"]');
  await page.waitForSelector('[data-testid="scrolltide-2d-bento"]', { timeout: 5000 });

  const desktopOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  assert.equal(desktopOverflow, false, 'desktop should have zero horizontal overflow');
  await desktop.close();

  // 2. Mobile 390x844
  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mPage = await mobile.newPage();
  mPage.on('pageerror', (err) => errors.push(`mobile pageerror: ${err.message}`));
  mPage.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`mobile console.error: ${msg.text()}`);
  });

  await mPage.goto(`${BASE_URL}/scrolltide`, { waitUntil: 'networkidle' });
  await mPage.waitForSelector('[data-testid="scrolltide-root"]', { timeout: 10000 });
  const mobileOverflow = await mPage.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  assert.equal(mobileOverflow, false, 'mobile 390px should have zero horizontal overflow');
  await mobile.close();

  assert.deepEqual(errors, [], `Unexpected browser errors: ${errors.join('; ')}`);
  console.log(
    'SCROLLTIDE_E2E_PASS',
    JSON.stringify({ desktopOverflow, mobileOverflow, scrolledPct: scrolledPct?.trim(), errors })
  );
} finally {
  if (browser) await browser.close();
  preview.kill();
}
