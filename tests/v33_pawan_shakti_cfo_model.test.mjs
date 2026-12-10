import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CFO_ASSUMPTIONS,
  runPawanShaktiModel,
  buildInvestorSummaryMarkdown,
} from '../src/lib/pawanShaktiCfoModel.ts';

test('Pawan Shakti CFO model reconciles Balance Sheet to 0 across all 3 scenarios', () => {
  for (const scenario of ['conservative', 'base', 'growth']) {
    const res = runPawanShaktiModel({ ...DEFAULT_CFO_ASSUMPTIONS, scenario });
    assert.equal(res.annual.length, 5);
    assert.equal(res.monthly.length, 12);
    assert.equal(res.maxBsDiff, 0, `${scenario} maxBsDiff should be 0`);
    for (const row of res.annual) {
      assert.ok(row.unitsSold <= row.capacityUnits, `${scenario} ${row.year} sales exceed capacity`);
    }
  }
});

test('Unapproved grants are excluded from committed capital and AEP uses defensible capacity factors', () => {
  const res = runPawanShaktiModel(DEFAULT_CFO_ASSUMPTIONS);
  assert.equal(res.committedCapital, 250000);
  assert.ok(res.pipelineCapital > res.committedCapital);
  for (const p of res.products) {
    assert.ok(p.capacityFactorPct > 0.1 && p.capacityFactorPct < 0.25);
    assert.ok(p.aepKwhYr < p.ratedWatts * 8.76 * 0.3);
  }
  const md = buildInvestorSummaryMarkdown(DEFAULT_CFO_ASSUMPTIONS);
  assert.ok(md.includes('TRL 4 benchtop'));
  assert.ok(md.includes('Unverified/Pending'));
});
