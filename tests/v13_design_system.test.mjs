import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buttonClasses, badgeClasses, fieldIds, inputClasses, panelClasses } from '../src/components/ui/uiClasses.ts';

const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('design tokens: the dark theme uses the night workshop palette', () => {
  const dark = css.slice(css.indexOf(':root.dark, html[data-theme="dark"]'));
  for (const [token, value] of [
    ['--hub-bg', '#0f1216'],
    ['--hub-surface-subtle', '#11161c'],
    ['--hub-surface', '#161b22'],
    ['--hub-ink', '#ede9df'],
    ['--hub-muted', '#95a0ad'],
    ['--hub-accent', '#2dd4bf'],
    ['--hub-amber', '#f59e0b'],
  ]) {
    assert.match(dark, new RegExp(`${token}:\\s*${value};`), `${token} should be ${value}`);
  }
});

test('design tokens: fonts and remapped brand scales are defined once in @theme', () => {
  assert.match(css, /--font-sans:\s*'IBM Plex Sans'/);
  assert.match(css, /--font-display:\s*'Bricolage Grotesque'/);
  assert.match(css, /--font-serif:\s*'IBM Plex Sans'/);
  assert.match(css, /--color-teal-500:\s*#e2a45b/);
  assert.match(css, /--color-sky-400:\s*#2ed4db/);
  assert.equal((css.match(/@theme\s*\{/g) || []).length, 1);
});

test('theme: dark is the default before first paint and fonts do not block rendering', () => {
  assert.match(html, /saved === 'light' \? false : saved === 'system' \?/);
  assert.match(html, /rel="preload" as="style"[^>]+Bricolage\+Grotesque/);
  assert.ok(!/<link href="https:\/\/fonts\.googleapis\.com[^>]+rel="stylesheet">/.test(html), 'no render-blocking font stylesheet');
});

// WCAG contrast of the main text pairs (computed, not eyeballed).
function lum(hex) {
  const c = hex.replace('#', '').match(/../g).map((h) => parseInt(h, 16) / 255);
  const [r, g, b] = c.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

test('contrast: text and accent pairs meet WCAG AA', () => {
  // dark theme (night workshop)
  assert.ok(ratio('#ede9df', '#161b22') >= 7, 'ink on surface');
  assert.ok(ratio('#95a0ad', '#161b22') >= 4.5, 'muted on surface');
  assert.ok(ratio('#95a0ad', '#0f1216') >= 4.5, 'muted on background');
  assert.ok(ratio('#2dd4bf', '#161b22') >= 4.5, 'teal text on surface');
  assert.ok(ratio('#0b1315', '#2dd4bf') >= 4.5, 'text on teal button');
  assert.ok(ratio('#f59e0b', '#161b22') >= 4.5, 'amber signal on surface');
  // light theme (warm field paper)
  assert.ok(ratio('#16191d', '#fcfbf8') >= 7, 'ink on paper surface');
  assert.ok(ratio('#575d66', '#f5f2eb') >= 4.5, 'muted on paper');
  assert.ok(ratio('#0f766e', '#fcfbf8') >= 4.5, 'teal text on paper');
  assert.ok(ratio('#ffffff', '#0f766e') >= 4.5, 'text on teal button (light)');
});

test('primitives: button recipes', () => {
  const primary = buttonClasses('primary', 'md');
  assert.match(primary, /bg-\[var\(--hub-accent\)\]/);
  assert.match(primary, /focus-visible:ring-2/);
  assert.match(primary, /h-10/);
  assert.match(buttonClasses('ghost', 'sm', { iconOnly: true }), /h-8 w-8/);
  assert.match(buttonClasses('secondary', 'lg', { block: true }), /w-full/);
  assert.equal(buttonClasses('nope', 'xx'), buttonClasses('secondary', 'md'), 'unknown values fall back');
});

test('primitives: badges, panels, inputs, field ids', () => {
  assert.match(badgeClasses('accent'), /--hub-accent/);
  assert.match(badgeClasses('bogus'), /--hub-muted/);
  assert.match(panelClasses({ interactive: true }), /hover:shadow/);
  assert.ok(!panelClasses({ padded: false }).includes('p-5'));
  assert.match(inputClasses(true), /--hub-red/);
  assert.deepEqual(fieldIds('f1', { hint: true, error: true }), { hintId: 'f1-hint', errorId: 'f1-error', describedBy: 'f1-hint f1-error' });
  assert.deepEqual(fieldIds('f2', {}), { hintId: undefined, errorId: undefined, describedBy: undefined });
});
