// Guards for the shared WebGL lifecycle (src/lib/webglContext.ts) and real boot progress.
// Behaviour is covered in a real browser by tests/e2e/universe.e2e.mjs; these
// fast checks stop new scenes from silently reintroducing context leaks.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

const walk = (dir) =>
  fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) => {
    const rel = path.join(dir, e.name);
    if (e.isDirectory()) return walk(rel);
    return /\.(ts|tsx)$/.test(e.name) ? [rel] : [];
  });

const rendererFiles = walk('src').filter((f) => /new\s+(THREE\.)?WebGLRenderer\s*\(/.test(read(f)));

test('every file that creates a WebGLRenderer releases it through releaseRenderer()', () => {
  assert.ok(rendererFiles.length >= 5, `expected the known scenes, found ${rendererFiles.join(', ')}`);
  for (const f of rendererFiles) {
    const src = read(f);
    assert.match(src, /from '(\.\.\/)+lib\/webglContext'/, `${f} must import the shared WebGL helper`);
    assert.ok(src.includes('releaseRenderer(renderer)'), `${f} must call releaseRenderer(renderer) on cleanup`);
    assert.ok(
      !/\brenderer\.dispose\(\)/.test(src),
      `${f} calls renderer.dispose() directly — use releaseRenderer(), which also frees the context`
    );
  }
});

test('helper releases the context and ignores its own intentional context loss', () => {
  const src = read('src/lib/webglContext.ts');
  assert.ok(src.includes('forceContextLoss()'));
  assert.ok(src.includes("webglReleasing = '1'"));
  assert.ok(src.includes("canvas.dataset.webglReleasing === '1'"));
  assert.ok(src.includes("getExtension('WEBGL_lose_context')"), 'probe context must be released');
});

test('Universe START screen uses real scene progress, not a timer', () => {
  const page = read('src/pages/UniversePage.tsx');
  assert.ok(!/setBootProgress/.test(page), 'the old timer-driven bootProgress must not return');
  assert.ok(page.includes('onLoadProgress={handleLoadProgress}'));
  assert.ok(page.includes('role="progressbar"'));
  assert.ok(page.includes('isWebGLAvailable()'), 'no-WebGL devices must skip the 3D chunk');

  const scene = read('src/components/universe/UniverseStudioScene.tsx');
  assert.ok(scene.includes("report(1, 'Studio ready')"), '100% is reported only on the first rendered frame');
  assert.ok(scene.includes('compileAsync(scene, camera)'));
  assert.ok(scene.includes('setRenderTarget(postfx.composer.readBuffer)'), 'precompile must target the composer buffer');
  assert.ok(scene.includes('watchContextLoss('));
});
