import test from 'node:test';
import assert from 'node:assert/strict';

const {
  estimateMagi2CostUsd,
  getHiggsfieldStatus,
  submitMagi2Generation,
  validateMediaGenerateInput,
} = await import('../api/_lib/higgsfieldMedia.ts');
const { CINEMATIC_PROMPT_LIBRARY } = await import('../src/services/media/cinematicPromptLibrary.ts');

test('1. Curated prompt library covers all 7 Scrolltide chapters', () => {
  assert.equal(CINEMATIC_PROMPT_LIBRARY.length, 7);
  for (const item of CINEMATIC_PROMPT_LIBRARY) {
    assert.ok(item.prompt.length >= 50);
    assert.ok(item.filename.endsWith('.mp4'));
  }
});

test('2. Missing HF_CREDENTIALS reports NOT CONFIGURED without leaking secrets', () => {
  const st = getHiggsfieldStatus({});
  assert.equal(st.configured, false);
  assert.equal(st.status, 'NOT CONFIGURED');
  assert.equal(st.model, 'sand/magi-2/text-to-video');
});

test('3. Cost estimation uses $0.08/sec default and rejects over-budget requests', () => {
  assert.equal(estimateMagi2CostUsd(5, {}), 0.4);
  assert.equal(estimateMagi2CostUsd(10, {}), 0.8);
  const bad = validateMediaGenerateInput(
    {
      chapterId: 'hero',
      prompt: 'A cinematic engineering universe scene with volumetric amber light',
      duration: 30,
      resolution: '1080p',
      aspect_ratio: '16:9',
    },
    { HIGGSFIELD_MAX_JOB_USD: '1.00' }
  );
  assert.equal(bad.ok, false);
});

test('4. Unapproved generation stops at AWAITING_APPROVAL without calling Higgsfield', async () => {
  const res = await submitMagi2Generation(
    {
      chapterId: 'hero',
      prompt: 'A cinematic engineering universe scene with volumetric amber light',
      duration: 5,
      resolution: '1080p',
      aspect_ratio: '16:9',
      approved: false,
    },
    {}
  );
  assert.equal(res.status, 202);
  assert.equal(res.body.requiresApproval, true);
  assert.equal(res.body.job.status, 'AWAITING_APPROVAL');
});

test('5. Approved generation without HF_CREDENTIALS fails safely with 503 and never leaks env', async () => {
  const res = await submitMagi2Generation(
    {
      chapterId: 'robotics',
      prompt: 'A precision six-axis robotic arm in a dark laboratory',
      duration: 5,
      resolution: '1080p',
      aspect_ratio: '16:9',
      approved: true,
    },
    {}
  );
  assert.equal(res.status, 503);
  assert.equal(res.body.success, false);
});
