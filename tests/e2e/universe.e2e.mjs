// Real-browser tests for the Digital Universe.
//
// Unlike tests/*.test.mjs (which read config and source text), these load the
// production build in Chromium and exercise what a visitor actually sees.
//
//   npm run build
//   npx playwright install chromium   # once
//   npm run test:e2e
//
// The 3D boot test is slow on machines without a GPU (headless Chromium falls
// back to SwiftShader, which links shaders in software); it has a long timeout.

import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { stripTypeScriptTypes } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const root = process.cwd();
const PORT = Number(process.env.E2E_PORT || 4179);
const BASE = `http://localhost:${PORT}`;
const GPU_ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

let server;
let browser;

const waitForServer = async () => {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(BASE);
      if (res.ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`vite preview did not start on ${BASE}`);
};

before(async () => {
  if (!fs.existsSync(path.join(root, 'dist', 'index.html'))) {
    throw new Error('dist/ missing — run `npm run build` before `npm run test:e2e`.');
  }
  server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], {
    cwd: root,
    stdio: 'ignore',
  });
  await waitForServer();
  browser = await chromium.launch({ args: GPU_ARGS });
});

after(async () => {
  await browser?.close();
  server?.kill();
});

/** Make every WebGL context request fail, as on devices without WebGL. */
const disableWebGL = (page) =>
  page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      if (typeof type === 'string' && type.startsWith('webgl')) return null;
      return original.call(this, type, ...rest);
    };
  });

const collectErrors = (page) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
};

test('without WebGL: 2D studio is offered and three.js is never downloaded', async () => {
  const page = await browser.newPage();
  await disableWebGL(page);
  const errors = collectErrors(page);
  const requested = [];
  page.on('request', (r) => requested.push(r.url()));

  await page.goto(`${BASE}/universe`);
  const status = page.getByTestId('universe-boot-status');
  await assert.doesNotReject(status.waitFor({ timeout: 15000 }));
  assert.match(await status.textContent(), /3D unavailable on this device · 2D studio ready/);
  assert.equal(await page.getByTestId('universe-webgl-canvas').count(), 0);
  assert.ok(
    !requested.some((u) => /three\.module|UniverseStudioScene/.test(u)),
    'three.js / scene chunks must not load when WebGL is unavailable'
  );
  assert.deepEqual(errors, []);
  await page.close();
});

test('whiteboard: drawing changes pixels and undo restores them (2D mode, real pointer input)', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await disableWebGL(page);
  const errors = collectErrors(page);
  await page.goto(`${BASE}/universe?station=whiteboard`);

  const board = page.getByLabel('Interactive engineering whiteboard drawing surface');
  await board.waitFor({ timeout: 15000 });
  await board.scrollIntoViewIfNeeded();
  const signature = () =>
    board.evaluate((c) => {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let h = 0;
      for (let i = 0; i < d.length; i += 97) h = (h * 31 + d[i]) >>> 0;
      return h;
    });

  const before = await signature();
  const box = await board.boundingBox();
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.3);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) {
    await page.mouse.move(box.x + box.width * (0.2 + i * 0.04), box.y + box.height * (0.3 + i * 0.03));
  }
  await page.mouse.up();
  const drawn = await signature();
  assert.notEqual(drawn, before, 'a stroke should change the canvas');

  await page.getByLabel('Undo sketch stroke').click();
  assert.equal(await signature(), before, 'undo should restore the pre-stroke canvas');
  assert.deepEqual(errors, []);
  await page.close();
});

test('releaseRenderer frees WebGL contexts; dispose() alone does not (regression guard)', async () => {
  // Serve three.js and the real helper source to a blank page, then mount and
  // unmount 24 renderers — more than Chromium's 16 live-context cap.
  const threeDir = path.join(root, 'node_modules', 'three', 'build');
  const helperTs = fs.readFileSync(path.join(root, 'src', 'lib', 'webglContext.ts'), 'utf8');
  const helperJs = stripTypeScriptTypes(helperTs);

  const page = await browser.newPage();
  await page.route('http://e2e.local/**', (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/') {
      return route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' });
    }
    if (url.pathname === '/webglContext.js') {
      return route.fulfill({ contentType: 'text/javascript', body: helperJs });
    }
    const file = path.join(threeDir, path.basename(url.pathname));
    return route.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(file, 'utf8') });
  });
  const warnings = [];
  page.on('console', (m) => {
    if (/too many active webgl contexts/i.test(m.text())) warnings.push(m.text());
  });
  await page.goto('http://e2e.local/');

  const cycle = (mode) =>
    page.evaluate(async (mode) => {
      const THREE = await import('http://e2e.local/three.module.js');
      const { releaseRenderer } = await import('http://e2e.local/webglContext.js');
      const kept = [];
      for (let i = 0; i < 24; i++) {
        const r = new THREE.WebGLRenderer();
        document.body.appendChild(r.domElement);
        r.render(new THREE.Scene(), new THREE.PerspectiveCamera());
        if (mode === 'release') releaseRenderer(r);
        else {
          r.dispose();
          kept.push(r); // simulates a still-referenced canvas (React ref, closure)
        }
      }
      return document.querySelectorAll('canvas').length;
    }, mode);

  const canvasesLeft = await cycle('release');
  assert.equal(canvasesLeft, 0, 'released canvases are detached');
  assert.deepEqual(warnings, [], 'releaseRenderer must not hit the context cap');

  await cycle('dispose-only');
  assert.ok(warnings.length > 0, 'control: dispose() alone should exhaust contexts (proves this test can fail)');
  await page.close();
});

test('3D boot: real progress (not a timer) reaches "Studio ready", then Enter dismisses the START screen', { timeout: 150000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = collectErrors(page);
  await page.goto(`${BASE}/universe`);

  const status = page.getByTestId('universe-boot-status');
  await status.waitFor({ timeout: 15000 });
  const seen = [];
  const deadline = Date.now() + 140000;
  while (Date.now() < deadline) {
    const pct = Number((await status.getAttribute('data-progress').catch(() => null)) ?? NaN);
    if (!Number.isNaN(pct) && seen.at(-1) !== pct) seen.push(pct);
    if (pct >= 100) break;
    await page.waitForTimeout(150);
  }

  assert.ok(seen.length >= 2, `expected several progress stages, saw ${JSON.stringify(seen)}`);
  assert.ok(seen[0] < 100, 'progress must start below 100%');
  assert.ok(seen.every((v, i) => i === 0 || v >= seen[i - 1]), `progress must be monotonic: ${JSON.stringify(seen)}`);
  assert.equal(seen.at(-1), 100);
  assert.match(await status.textContent(), /^Studio ready/);
  assert.equal(await page.getByRole('progressbar', { name: 'Studio loading progress' }).getAttribute('aria-valuenow'), '100');
  assert.equal(await page.locator('[data-testid=universe-webgl-canvas] canvas').count(), 1);

  await page.keyboard.press('Enter');
  await page.getByTestId('universe-entry-screen').waitFor({ state: 'detached', timeout: 10000 });
  assert.deepEqual(errors, []);
  await page.close();
});
