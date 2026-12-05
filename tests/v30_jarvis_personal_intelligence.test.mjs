import test from 'node:test';
import assert from 'node:assert/strict';
import {
  memoryEvidenceClass,
  isUsableAsFact,
  needsReverification,
  confirmPatch,
  correctionPatch,
  outdatedPatch,
  planExtractedCandidate,
  buildMemoryContext,
  toCloudMemory,
  fromCloudMemory,
  LEGACY_CLOUD_CATEGORIES,
} from '../src/lib/jarvis/memoryPolicy.ts';
import { JARVIS_MODES, getJarvisMode } from '../src/lib/jarvis/modes.ts';
import {
  findRepeatedPostponements,
  findNeglectedProjects,
  assessLoad,
  buildMorningBriefing,
  buildEveningReview,
  buildWeeklyReport,
  findFocusBlock,
  evidencePromptBlock,
  LOAD_LIMITS,
} from '../src/lib/jarvis/evidence.ts';
import {
  EXERCISES,
  RUBRIC,
  recommendedLevel,
  pickExercise,
  parseEvaluation,
  summarizeProgress,
  overallScore,
  buildEvaluationPrompt,
} from '../src/lib/jarvis/thinkingGym.ts';
import { createTaskMutations } from '../src/services/sync/taskMutations.ts';
import { COMPANION_AGENTS, selectCompanionAgent, classifyCompanionActionTier } from '../src/lib/companionAgents.ts';
import { buildJarvisSystemPrompt } from '../src/lib/companionIdentity.ts';

const NOW = new Date('2026-12-05T10:00:00.000Z');
const mem = (over = {}) => ({
  id: 'm1',
  category: 'project',
  title: 'Turbine baseline',
  content: 'TRL 4 benchtop prototype with planetary gearbox',
  source: 'manual',
  importance: 7,
  confidence: 1,
  durability: 'long_term',
  verified_by_user: false,
  status: 'active',
  tags: [],
  created_at: '2026-11-01T00:00:00.000Z',
  updated_at: '2026-11-01T00:00:00.000Z',
  ...over,
});
const jaccard = (a, b) => {
  const A = new Set(a.toLowerCase().split(/\W+/).filter(Boolean));
  const B = new Set(b.toLowerCase().split(/\W+/).filter(Boolean));
  const inter = [...A].filter((x) => B.has(x)).length;
  return inter / (new Set([...A, ...B]).size || 1);
};

// ── Memory correctness ───────────────────────────────────────────────────────

test('memory evidence classes separate confirmed facts, observations and AI suggestions', () => {
  assert.equal(memoryEvidenceClass(mem({ source: 'manual' })), 'verified');
  assert.equal(memoryEvidenceClass(mem({ source: 'conversation' })), 'suggestion', 'legacy auto-extracted memory is not a fact');
  assert.equal(memoryEvidenceClass(mem({ source: 'awareness' })), 'observed');
  assert.equal(memoryEvidenceClass(mem({ status: 'suggested', origin: 'ai_suggestion' })), 'suggestion');
  assert.equal(memoryEvidenceClass(mem({ status: 'outdated', verified_by_user: true })), 'outdated');
  assert.equal(memoryEvidenceClass(mem({ source: 'conversation', verified_by_user: true })), 'verified');
});

test('only confirmed or observed, shared, unexpired memories are usable as facts', () => {
  assert.equal(isUsableAsFact(mem(), NOW), true);
  assert.equal(isUsableAsFact(mem({ status: 'suggested', origin: 'ai_suggestion' }), NOW), false);
  assert.equal(isUsableAsFact(mem({ visibility: 'private' }), NOW), false);
  assert.equal(isUsableAsFact(mem({ expires_at: '2026-12-01T00:00:00.000Z' }), NOW), false);
  assert.equal(isUsableAsFact(mem({ status: 'outdated' }), NOW), false);
});

test('an AI guess never becomes a permanent fact without user confirmation', () => {
  const guess = mem({ status: 'suggested', origin: 'ai_suggestion', source: 'conversation', confidence: 0.5 });
  assert.equal(isUsableAsFact(guess, NOW), false);
  const confirmed = { ...guess, ...confirmPatch(NOW.toISOString()) };
  assert.equal(memoryEvidenceClass(confirmed), 'verified');
  assert.equal(confirmed.last_verified_at, NOW.toISOString());
  assert.equal(isUsableAsFact(confirmed, NOW), true);
});

test('corrections become confirmed facts; outdated memories drop out', () => {
  const corrected = { ...mem({ source: 'conversation' }), ...correctionPatch({ content: 'Moved to direct drive' }, NOW.toISOString()) };
  assert.equal(corrected.content, 'Moved to direct drive');
  assert.equal(memoryEvidenceClass(corrected), 'verified');
  const old = { ...mem(), ...outdatedPatch(NOW.toISOString()) };
  assert.equal(isUsableAsFact(old, NOW), false);
});

test('extracted candidates become suggestions, skip duplicates, and never supersede a fact', () => {
  const fact = mem({ id: 'fact', title: 'Gearbox choice', content: 'Using planetary gearbox for turbine', verified_by_user: true });
  const dup = planExtractedCandidate({ category: 'project', title: 'Gearbox choice', content: 'Using planetary gearbox for turbine' }, [fact], jaccard);
  assert.equal(dup.action, 'skip_duplicate');
  const contra = planExtractedCandidate(
    { category: 'project', title: 'Gearbox choice', content: 'Using direct drive generator instead of planetary gearbox for turbine' },
    [fact],
    jaccard
  );
  assert.equal(contra.action, 'suggest');
  assert.equal(contra.relatedId, 'fact', 'only linked for review — not superseded');
});

test('verified memories older than 90 days are flagged for re-checking', () => {
  assert.equal(needsReverification(mem({ last_verified_at: '2026-08-01T00:00:00.000Z' }), NOW), true);
  assert.equal(needsReverification(mem({ last_verified_at: '2026-11-20T00:00:00.000Z' }), NOW), false);
  assert.equal(needsReverification(mem({ source: 'conversation' }), NOW), false, 'suggestions are not facts to re-verify');
});

test('prompt context labels facts, stale memories and unconfirmed suggestions separately', () => {
  const ctx = buildMemoryContext(
    [mem({ id: 'a', last_verified_at: '2026-11-30T00:00:00.000Z' }), mem({ id: 'b', title: 'Old', last_verified_at: '2026-06-01T00:00:00.000Z' })],
    [mem({ id: 'c', title: 'Maybe', status: 'suggested', origin: 'ai_suggestion' })],
    NOW
  );
  assert.equal(ctx.facts.length, 1);
  assert.match(ctx.facts[0], /user-confirmed/);
  assert.equal(ctx.stale.length, 1);
  assert.match(ctx.unconfirmed[0], /unconfirmed/);
  const prompt = buildJarvisSystemPrompt({ memoryContext: ctx, modeProtocol: 'CHALLENGE MODE', evidenceBlock: 'EVIDENCE FROM RECORDS' });
  assert.match(prompt, /UNCONFIRMED AI SUGGESTIONS — NOT facts/);
  assert.match(prompt, /Never invent personal history/);
  assert.match(prompt, /CHALLENGE MODE/);
  assert.match(prompt, /EVIDENCE FROM RECORDS/);
});

test('cloud mapping keeps suggestions/private on device and round-trips new categories and states', () => {
  assert.equal(toCloudMemory(mem({ status: 'suggested', origin: 'ai_suggestion' })), null);
  assert.equal(toCloudMemory(mem({ visibility: 'private' })), null);
  const lesson = mem({ category: 'lesson', status: 'outdated', origin: 'user_confirmed', verified_by_user: true, last_verified_at: '2026-11-30T08:00:00.000Z' });
  const row = toCloudMemory(lesson);
  assert.ok(LEGACY_CLOUD_CATEGORIES.includes(row.category), 'uploaded category fits the current cloud constraint');
  assert.equal(row.status, 'archived');
  assert.equal('origin' in row, false, 'no unknown cloud columns');
  const back = fromCloudMemory({ ...row, user_id: 'u1', embedding: '[0.1]' }, undefined);
  assert.equal(back.category, 'lesson');
  assert.equal(back.status, 'outdated');
  assert.equal(back.origin, 'user_confirmed');
  assert.equal(back.last_verified_at, '2026-11-30T00:00:00.000Z');
  assert.equal('embedding' in back, false);
  assert.equal('user_id' in back, false);
});

test('a cloud pull does not erase local-only fields', () => {
  const local = mem({ origin: 'user_confirmed', visibility: 'agents', last_verified_at: '2026-12-01T00:00:00.000Z' });
  const merged = fromCloudMemory({ ...toCloudMemory(local), title: 'Edited elsewhere', origin: null }, local);
  assert.equal(merged.title, 'Edited elsewhere');
  assert.equal(merged.origin, 'user_confirmed');
  assert.equal(merged.visibility, 'agents');
  assert.equal(merged.last_verified_at, '2026-12-01T00:00:00.000Z');
});

// ── Agent routing & permissions ─────────────────────────────────────────────

test('new specialists exist and are routed by intent', () => {
  for (const id of ['thinking_partner', 'growth_coach', 'strategist', 'accountability']) assert.ok(COMPANION_AGENTS[id], id);
  assert.equal(selectCompanionAgent('challenge my idea: the assumption is that blade cost dominates').id, 'thinking_partner');
  assert.equal(selectCompanionAgent('I keep postponing this, why am I so behind?').id, 'accountability');
  assert.equal(selectCompanionAgent('help me build a 90-day roadmap').id, 'strategist');
  assert.equal(selectCompanionAgent('anything', 'growth_coach').id, 'growth_coach', 'explicit choice wins');
});

test('research mentor forbids fabricated citations', () => {
  assert.match(COMPANION_AGENTS.research.systemGuidance, /NEVER invent papers/);
});

test('specialist tools respect the permission tiers', () => {
  for (const id of ['thinking_partner', 'growth_coach']) {
    for (const tool of COMPANION_AGENTS[id].allowedTools) {
      assert.equal(classifyCompanionActionTier(tool).policyLabel, 'automatic', `${id}:${tool} should not change records`);
    }
  }
  assert.equal(classifyCompanionActionTier('update_task').policyLabel, 'approval_required');
  assert.equal(classifyCompanionActionTier('financial_transfer').policyLabel, 'restricted');
  assert.equal(classifyCompanionActionTier('force_push').policyLabel, 'restricted');
});

test('every mode maps to a real agent and a protocol', () => {
  assert.equal(JARVIS_MODES.length, 8);
  for (const m of JARVIS_MODES) {
    if (m.agent) assert.ok(COMPANION_AGENTS[m.agent], m.id);
    assert.ok(m.protocol.length > 20, m.id);
  }
  assert.equal(getJarvisMode('challenge').agent, 'thinking_partner');
  assert.equal(getJarvisMode(undefined).id, 'talk');
  assert.match(getJarvisMode('review').protocol, /Do not invent a productivity score/);
});

// ── Evidence engine ──────────────────────────────────────────────────────────

const T = (over) => ({ text: 'Task', area: 'PAWAN SHAKTI', priority: 'medium', starred: false, done: false, created_at: '2026-11-01T00:00:00.000Z', updated_at: '2026-11-01T00:00:00.000Z', ...over });
const EMPTY = { today: '2026-12-05', tasks: [], taskEvents: [], goals: [], milestones: [], habits: [], habitLogs: [], focusSessions: [], notes: [], events: [], projects: [] };

test('repeated postponement means moved LATER at least twice on an open task', () => {
  const tasks = [T({ id: 'a', text: 'Order magnets', due_date: '2026-12-09' }), T({ id: 'b', text: 'Done one', done: true })];
  const taskEvents = [
    { id: '1', task_id: 'a', task_text: 'Order magnets', kind: 'rescheduled', from: '2026-12-01', to: '2026-12-03', at: '2026-12-01T09:00:00Z' },
    { id: '2', task_id: 'a', task_text: 'Order magnets', kind: 'rescheduled', from: '2026-12-03', to: '2026-12-09', at: '2026-12-03T09:00:00Z' },
    { id: '3', task_id: 'a', task_text: 'Order magnets', kind: 'rescheduled', from: '2026-12-09', to: '2026-12-02', at: '2026-12-04T09:00:00Z' },
    { id: '4', task_id: 'b', task_text: 'Done one', kind: 'rescheduled', from: '2026-12-01', to: '2026-12-05', at: '2026-12-01T09:00:00Z' },
    { id: '5', task_id: 'b', task_text: 'Done one', kind: 'rescheduled', from: '2026-12-05', to: '2026-12-08', at: '2026-12-02T09:00:00Z' },
  ];
  const out = findRepeatedPostponements({ tasks, taskEvents });
  assert.equal(out.length, 1);
  assert.equal(out[0].times, 2, 'moving earlier does not count');
  assert.equal(out[0].firstDue, '2026-12-01');
});

test('neglected projects are active projects with no recent linked activity', () => {
  const projects = [
    { id: 'p1', title: 'Pawan Shakti', status: 'active', area: 'PAWAN SHAKTI', updated_at: '2026-11-01T00:00:00Z' },
    { id: 'p2', title: 'Robotics', status: 'active', area: 'IvLabs', updated_at: '2026-11-01T00:00:00Z' },
    { id: 'p3', title: 'Paused', status: 'on_hold', area: 'X', updated_at: '2026-01-01T00:00:00Z' },
  ];
  const tasks = [T({ id: 't1', project_id: 'p1', updated_at: '2026-12-04T00:00:00Z' }), T({ id: 't2', project_id: 'p2', updated_at: '2026-11-10T00:00:00Z' })];
  const out = findNeglectedProjects({ ...EMPTY, projects, tasks });
  assert.deepEqual(out.map((p) => p.title), ['Robotics']);
  assert.equal(out[0].daysSince, 25);
});

test('overcommitment uses the documented thresholds', () => {
  const goals = Array.from({ length: LOAD_LIMITS.activeGoals + 1 }, (_, i) => ({ id: `g${i}`, title: `G${i}`, area: 'X', status: 'active' }));
  const load = assessLoad({ ...EMPTY, goals });
  assert.equal(load.overcommitted, true);
  assert.match(load.reasons[0], /active goals/);
  assert.equal(assessLoad(EMPTY).overcommitted, false);
});

test('morning briefing is computed from records and reports emptiness honestly', () => {
  const empty = buildMorningBriefing(EMPTY);
  assert.equal(empty.isEmpty, true);
  assert.equal(empty.objective, null);
  const b = buildMorningBriefing({
    ...EMPTY,
    tasks: [
      T({ id: 'x', text: 'Overdue urgent', priority: 'urgent', due_date: '2026-12-01' }),
      T({ id: 'y', text: 'Low later', priority: 'low', due_date: '2026-12-20' }),
      T({ id: 'z', text: 'Due today', priority: 'high', due_date: '2026-12-05' }),
    ],
    events: [
      { id: 'e1', title: 'Standup', date: '2026-12-05', start_time: '09:00', end_time: '09:30', kind: 'Meeting' },
      { id: 'e2', title: 'Review', date: '2026-12-05', start_time: '09:15', end_time: '10:00', kind: 'Meeting' },
    ],
  });
  assert.equal(b.objective.text, 'Overdue urgent');
  assert.match(b.objective.reason, /overdue/);
  assert.equal(b.priorities[0].text, 'Due today');
  assert.ok(b.obstacles.some((o) => /Calendar conflict/.test(o)));
  assert.equal(b.focusBlock.start, '10:00');
});

test('focus block falls back to a labelled default when no timed events exist', () => {
  const block = findFocusBlock([], '2026-12-05');
  assert.equal(block.start, '09:00');
  assert.match(block.basis, /no timed events/);
});

test('evening review lists only recorded activity and leaves reflection to the user', () => {
  const r = buildEveningReview({
    ...EMPTY,
    tasks: [T({ id: 'd', text: 'Finished', done: true, updated_at: '2026-12-05T15:00:00Z' })],
    taskEvents: [{ id: '1', task_id: 'q', task_text: 'Pushed', kind: 'rescheduled', from: '2026-12-05', to: '2026-12-06', at: '2026-12-05T18:00:00Z' }],
    focusSessions: [{ id: 'f', date: '2026-12-05', preset: 'deep', planned_minutes: 50, break_minutes: 10, label: 'CAD', started_at: '2026-12-05T10:00:00Z', ended_at: '2026-12-05T10:45:00Z', actual_minutes: 45, completed: false, interruptions: 1, distractions: [{ id: 'x', text: 'Phone', at: 'x' }] }],
    habits: [{ id: 'h', title: 'Read', area: 'Personal', weekly_target: 7, archived: false }],
  });
  assert.deepEqual(r.completed, ['Finished']);
  assert.deepEqual(r.postponed, [{ text: 'Pushed', to: '2026-12-06' }]);
  assert.equal(r.focusMinutes, 45);
  assert.deepEqual(r.distractions, ['Phone']);
  assert.deepEqual(r.habitsOpen, ['Read']);
  assert.equal(r.openQuestions.length, 3);
});

test('weekly report metrics carry formulas and evidence; nothing is scored without data', () => {
  const w = buildWeeklyReport({
    ...EMPTY,
    tasks: [
      T({ id: 'a', text: 'Kept', due_date: '2026-12-02', done: true, updated_at: '2026-12-02T10:00:00Z' }),
      T({ id: 'b', text: 'Missed', due_date: '2026-12-03' }),
    ],
  });
  assert.equal(w.weekStart, '2026-11-30');
  for (const m of w.metrics) {
    assert.ok(m.formula.length > 10, m.label);
    assert.ok(Array.isArray(m.evidence));
  }
  assert.equal(w.metrics.find((m) => m.label === 'Commitments kept').value, '1/2');
  assert.deepEqual(w.missed, ['Missed (due 2026-12-03)']);
  assert.equal(w.metrics.find((m) => m.label === 'Weekly milestones').value, 'none planned');
  assert.ok(w.notMeasured.length > 0);
  assert.equal(buildWeeklyReport(EMPTY).metrics.some((m) => /score/i.test(m.label)), false);
});

test('evidence prompt block states it is computed', () => {
  assert.match(evidencePromptBlock({ ...EMPTY, tasks: [T({ id: 'a', text: 'X' })] }, ['today', 'postponements']), /computed, not guessed/);
  assert.equal(evidencePromptBlock(EMPTY, []), '');
});

// ── Task lifecycle evidence ─────────────────────────────────────────────────

test('task mutations emit lifecycle events without ever failing the change', async () => {
  const rows = new Map();
  const events = [];
  const store = {
    add: async (t) => rows.set(t.id, { ...t }),
    update: async (id, ch) => rows.set(id, { ...rows.get(id), ...ch }),
    put: async (t) => rows.set(t.id, { ...t }),
    delete: async (id) => rows.delete(id),
    bulkDelete: async (ids) => ids.forEach((id) => rows.delete(id)),
    get: async (id) => rows.get(id),
  };
  let n = 0;
  const tasks = createTaskMutations(store, { enqueueChange: async () => {} }, {
    now: () => `2026-12-05T10:00:0${n++ % 10}.000Z`,
    today: () => '2026-12-05',
    newId: () => `t${rows.size + 1}`,
    onEvent: (e) => events.push(e),
  });
  const { task } = await tasks.create({ text: 'Bench test', area: 'PAWAN SHAKTI', priority: 'high', starred: false, done: false, due_date: '2026-12-05' });
  await tasks.scheduleFor(task, '2026-12-08');
  await tasks.scheduleFor({ ...task, due_date: '2026-12-08' }, '2026-12-08');
  await tasks.toggleDone(rows.get(task.id));
  await tasks.toggleDone(rows.get(task.id));
  await tasks.remove(rows.get(task.id));
  assert.deepEqual(events.map((e) => e.kind), ['created', 'rescheduled', 'completed', 'reopened', 'deleted']);
  assert.equal(events[1].from, '2026-12-05');
  assert.equal(events[1].to, '2026-12-08');

  const failing = createTaskMutations(store, { enqueueChange: async () => {} }, { onEvent: () => { throw new Error('db full'); } });
  const res = await failing.create({ text: 'Still saved', area: 'X', priority: 'low', starred: false, done: false });
  assert.ok(rows.has(res.task.id), 'a logging failure never blocks the task change');
});

// ── Thinking Gym ─────────────────────────────────────────────────────────────

const assess = (over) => ({ id: Math.random().toString(36), exercise_id: 'fp-1', type: 'first_principles', level: 2, answer: 'x', scores: Object.fromEntries(RUBRIC.map((r) => [r.id, 3])), overall: 3, strengths: [], improvements: [], evaluator: 'ai', created_at: '2026-12-01T00:00:00Z', ...over });

test('gym has exercises at all four levels and covers all ten reasoning types', () => {
  for (const lvl of [1, 2, 3, 4]) assert.ok(EXERCISES.some((e) => e.level === lvl), `level ${lvl}`);
  const types = new Set(EXERCISES.map((e) => e.type));
  assert.equal(types.size, 10);
  assert.equal(new Set(EXERCISES.map((e) => e.id)).size, EXERCISES.length, 'unique ids');
});

test('difficulty adapts from recent assessments', () => {
  assert.equal(recommendedLevel([]), 1);
  const strong = [1, 2, 3].map((i) => assess({ overall: 4.5, level: 2, created_at: `2026-12-0${i}T00:00:00Z` }));
  assert.equal(recommendedLevel(strong), 3);
  const weak = [1, 2, 3].map((i) => assess({ overall: 2, level: 2, created_at: `2026-12-0${i}T00:00:00Z` }));
  assert.equal(recommendedLevel(weak), 1);
  const expert = [1, 2, 3].map((i) => assess({ overall: 5, level: 4, created_at: `2026-12-0${i}T00:00:00Z` }));
  assert.equal(recommendedLevel(expert), 4, 'stays at the top level');
});

test('exercise picker avoids recent repeats', () => {
  const history = [assess({ exercise_id: 'fp-1', level: 1, created_at: '2026-12-04T00:00:00Z' })];
  for (let i = 0; i < 20; i++) {
    const ex = pickExercise(history, { level: 1, random: () => i / 20 });
    assert.notEqual(ex.id, 'fp-1');
    assert.equal(ex.level, 1);
  }
});

test('evaluation parsing accepts valid rubric JSON and rejects anything else', () => {
  const good = parseEvaluation('Here you go:\n{"scores":{"clarity":4,"assumptions":2,"evidence":3,"logic":5,"alternatives":1,"creativity":3,"practicality":9},"strengths":["clear"],"improvements":["test it"],"next_question":"What would falsify it?"}');
  assert.ok(good);
  assert.equal(good.scores.practicality, 5, 'clamped to 5');
  assert.equal(overallScore(good.scores), 3.3);
  assert.equal(parseEvaluation('no json here'), null);
  assert.equal(parseEvaluation('{"scores":{"clarity":4}}'), null, 'missing criteria');
  assert.equal(parseEvaluation('{bad json'), null);
  assert.match(buildEvaluationPrompt(EXERCISES[0], 'answer'), /REASONING PROCESS/);
});

test('progress compares first 5 vs recent 5 only with enough real history', () => {
  const few = summarizeProgress([assess({})]);
  assert.equal(few.criteria[0].firstAvg, null);
  assert.match(few.trendNote, /5 more exercises/);
  const hist = Array.from({ length: 10 }, (_, i) =>
    assess({ created_at: `2026-11-${String(10 + i).padStart(2, '0')}T00:00:00Z`, scores: Object.fromEntries(RUBRIC.map((r) => [r.id, i < 5 ? 2 : 4])) })
  );
  const p = summarizeProgress(hist);
  assert.equal(p.count, 10);
  assert.equal(p.criteria[0].firstAvg, 2);
  assert.equal(p.criteria[0].recentAvg, 4);
  assert.equal(p.criteria[0].delta, 2);
});
