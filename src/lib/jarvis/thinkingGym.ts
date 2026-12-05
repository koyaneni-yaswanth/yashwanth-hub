/**
 * Thinking Gym — practice exercises, a reasoning rubric, adaptive difficulty and progress
 * history built ONLY from stored assessments. Pure; unit-tested.
 */

export type GymType =
  | 'first_principles'
  | 'engineering'
  | 'logic'
  | 'systems'
  | 'hypothesis'
  | 'decision'
  | 'root_cause'
  | 'creative'
  | 'critical'
  | 'reflection';

export type GymLevel = 1 | 2 | 3 | 4;
export const LEVEL_LABEL: Record<GymLevel, string> = { 1: 'Beginner', 2: 'Intermediate', 3: 'Advanced', 4: 'Expert' };

export const GYM_TYPE_LABEL: Record<GymType, string> = {
  first_principles: 'First principles',
  engineering: 'Engineering problem-solving',
  logic: 'Logical reasoning',
  systems: 'Systems thinking',
  hypothesis: 'Scientific hypothesis',
  decision: 'Decision simulation',
  root_cause: 'Root cause',
  creative: 'Creative ideation',
  critical: 'Critical analysis',
  reflection: 'Reflection',
};

export interface GymExercise {
  id: string;
  type: GymType;
  level: GymLevel;
  title: string;
  prompt: string;
}

export const RUBRIC = [
  { id: 'clarity', label: 'Clarity', describe: 'Is the problem and the answer stated precisely?' },
  { id: 'assumptions', label: 'Assumption quality', describe: 'Are assumptions surfaced, justified and tested?' },
  { id: 'evidence', label: 'Evidence', describe: 'Are claims backed by data, physics, sources or reasoning?' },
  { id: 'logic', label: 'Logical consistency', describe: 'Does each step follow without gaps or contradictions?' },
  { id: 'alternatives', label: 'Alternative explanations', describe: 'Were other explanations or options considered?' },
  { id: 'creativity', label: 'Creativity', describe: 'Is there an original or non-obvious angle?' },
  { id: 'practicality', label: 'Practical applicability', describe: 'Could this be acted on or tested?' },
] as const;
export type RubricId = (typeof RUBRIC)[number]['id'];

export const EXERCISES: GymExercise[] = [
  // Beginner
  { id: 'fp-1', type: 'first_principles', level: 1, title: 'Why do turbine blades twist?', prompt: 'Explain from first principles why small wind turbine blades are twisted along their length. Start from what the air "sees" at the root versus the tip.' },
  { id: 'lg-1', type: 'logic', level: 1, title: 'Spot the flaw', prompt: '"Every prototype we tested indoors worked. Our field site is just bigger, so the prototype will work in the field." Identify the logical flaw and restate what would actually need to be true.' },
  { id: 'rc-1', type: 'root_cause', level: 1, title: 'The flaky sensor', prompt: 'A torque sensor reading drifts upward over 20 minutes of every test, then resets after a power cycle. List possible root causes, rank them, and describe the single fastest test to separate the top two.' },
  { id: 'rf-1', type: 'reflection', level: 1, title: 'A week in review', prompt: 'Pick one thing that went worse than expected this week. What did you expect, what happened, what was in your control, and what will you do differently?' },
  { id: 'cr-1', type: 'creative', level: 1, title: 'Ten uses', prompt: 'Your small wind turbine produces more power than the site needs on windy nights. Generate at least 8 genuinely different uses for the surplus, then pick the most practical one and explain why.' },
  // Intermediate
  { id: 'en-2', type: 'engineering', level: 2, title: 'Gearbox or direct drive?', prompt: 'For a 1–3 kW small wind turbine, argue for a planetary gearbox versus a direct-drive axial-flux generator. Identify the 3 factors that matter most, how you would quantify each, and which data would settle it.' },
  { id: 'sy-2', type: 'systems', level: 2, title: 'Feedback loops in a startup', prompt: 'Draw (in words) the main reinforcing and balancing loops between prototype testing, investor interest, hiring and burn rate for a hardware startup. Where is the best leverage point?' },
  { id: 'hy-2', type: 'hypothesis', level: 2, title: 'Testable or not?', prompt: 'Turn "our blade design is more efficient" into a falsifiable hypothesis with a measurable variable, a control, the expected effect size and what result would prove it wrong.' },
  { id: 'dc-2', type: 'decision', level: 2, title: 'Two good offers', prompt: 'You can spend the next 8 weeks either running a closed-loop bench test (TRL 5 evidence) or preparing a grant application due in 6 weeks. Lay out options, criteria, probabilities and the reversible vs irreversible parts, then decide.' },
  { id: 'ct-2', type: 'critical', level: 2, title: 'Read the claim', prompt: 'A vendor claims their generator is "40% more efficient than competitors". List the questions you must ask before believing it and what evidence would satisfy each.' },
  { id: 'lg-2', type: 'logic', level: 2, title: 'Correlation trap', prompt: 'Robot runs with the new controller had 30% fewer collisions, but they were also run on a smoother floor. Explain what can and cannot be concluded and design the comparison you would run.' },
  // Advanced
  { id: 'fp-3', type: 'first_principles', level: 3, title: 'Betz limit intuition', prompt: 'Without quoting the formula first, reason out why no turbine can extract all the kinetic energy of the wind. Then estimate the ideal power available from a 2 m rotor at 6 m/s and state your assumptions.' },
  { id: 'en-3', type: 'engineering', level: 3, title: 'ROS 2 latency budget', prompt: 'A ROS 2 manipulation pipeline (camera → perception → planner → CAN-bus arm) must react within 150 ms. Build a latency budget per stage, identify where it will most likely be blown, and propose measurements to confirm.' },
  { id: 'sy-3', type: 'systems', level: 3, title: 'Second-order effects', prompt: 'If your region subsidised small wind turbines by 50% next year, map the second- and third-order effects on suppliers, installers, grid operators and your startup. Which effect is most likely to surprise people?' },
  { id: 'hy-3', type: 'hypothesis', level: 3, title: 'Design the experiment', prompt: 'You suspect blade flutter above 9 m/s causes the power dip you see. Design an experiment that isolates flutter from generator saturation and controller limits. Include variables, instrumentation and confounders.' },
  { id: 'rc-3', type: 'root_cause', level: 3, title: 'Swarm divergence', prompt: 'In SITL a 3-drone swarm holds formation; on hardware the formation slowly drifts apart within 2 minutes. Produce a structured root-cause tree and the order in which you would test the branches.' },
  // Expert
  { id: 'dc-4', type: 'decision', level: 4, title: 'Pivot or persist?', prompt: 'Eighteen months in, technical progress is solid but customer pull is weak. Build a decision framework for pivot vs persist: what evidence would trigger each, what you would test in 30 days, and how you would guard against sunk-cost bias.' },
  { id: 'ct-4', type: 'critical', level: 4, title: 'Review a paper', prompt: 'Choose a robot-learning or control paper you know well. Critique its central claim: experimental design, baselines, statistical strength, generalisation and what result would overturn it. Do not invent details you are unsure of — say so.' },
  { id: 'en-4', type: 'engineering', level: 4, title: 'Nonlinear control choice', prompt: 'For pitch/torque control of a small turbine across low, rated and storm winds, compare gain-scheduled PID, LQR around operating points and nonlinear MPC. Decide, justify with the dominant nonlinearities, and state what you would validate first.' },
  { id: 'cr-4', type: 'creative', level: 4, title: 'Constraint inversion', prompt: 'List the five hardest constraints on your current robotics or turbine project. Invert each ("what if this were an advantage?") and develop the single most promising idea into a one-paragraph concept with a first test.' },
];

export interface ThinkingAssessment {
  id: string;
  exercise_id: string;
  type: GymType;
  level: GymLevel;
  answer: string;
  scores: Record<RubricId, number>;
  overall: number;
  strengths: string[];
  improvements: string[];
  /** A sharper question the user could ask next time. */
  next_question?: string;
  evaluator: 'ai' | 'self';
  provider?: string;
  created_at: string;
}

export function overallScore(scores: Record<RubricId, number>): number {
  const vals = RUBRIC.map((r) => scores[r.id]).filter((v) => typeof v === 'number');
  if (vals.length === 0) return 0;
  return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
}

/**
 * Adaptive level from the last 3 assessments: average ≥ 4.2 → one level up, ≤ 2.5 → one level down.
 * With no history, start at Beginner.
 */
export function recommendedLevel(history: ThinkingAssessment[]): GymLevel {
  if (history.length === 0) return 1;
  const recent = [...history].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 3);
  const current = recent[0].level;
  const avg = recent.reduce((s, a) => s + a.overall, 0) / recent.length;
  if (avg >= 4.2 && current < 4) return (current + 1) as GymLevel;
  if (avg <= 2.5 && current > 1) return (current - 1) as GymLevel;
  return current;
}

/** Picks an exercise at the given (or recommended) level, avoiding the most recent ones. */
export function pickExercise(history: ThinkingAssessment[], opts: { level?: GymLevel; type?: GymType; random?: () => number } = {}): GymExercise {
  const level = opts.level ?? recommendedLevel(history);
  const recentIds = new Set([...history].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 5).map((h) => h.exercise_id));
  const nearest = (lvl: GymLevel) => EXERCISES.filter((e) => e.level === lvl && (!opts.type || e.type === opts.type));
  let pool = nearest(level);
  if (pool.length === 0) pool = EXERCISES.filter((e) => !opts.type || e.type === opts.type);
  if (pool.length === 0) pool = EXERCISES;
  const fresh = pool.filter((e) => !recentIds.has(e.id));
  const choices = fresh.length ? fresh : pool;
  const r = opts.random ?? Math.random;
  return choices[Math.floor(r() * choices.length) % choices.length];
}

export function buildEvaluationPrompt(ex: GymExercise, answer: string): string {
  return `You are evaluating a reasoning exercise in a personal Thinking Gym. Assess the REASONING PROCESS, not just whether the conclusion is right.

EXERCISE (${GYM_TYPE_LABEL[ex.type]}, ${LEVEL_LABEL[ex.level]}): ${ex.title}
${ex.prompt}

LEARNER'S ANSWER:
<answer>
${answer.slice(0, 6000)}
</answer>

Score each criterion from 1 (absent) to 5 (excellent), judging only what is in the answer:
${RUBRIC.map((r) => `- ${r.id}: ${r.describe}`).join('\n')}

Be honest and specific; quote or reference parts of the answer. Do not invent facts about the learner.
Return ONLY valid JSON, no prose, exactly in this shape:
{"scores":{"clarity":3,"assumptions":3,"evidence":3,"logic":3,"alternatives":3,"creativity":3,"practicality":3},"strengths":["..."],"improvements":["..."],"next_question":"..."}`;
}

/** Parses and validates the model's JSON. Returns null if it is not a usable evaluation. */
export function parseEvaluation(text: string): Pick<ThinkingAssessment, 'scores' | 'strengths' | 'improvements' | 'next_question'> | null {
  const match = String(text || '').match(/\{[\s\S]*\}/);
  if (!match) return null;
  let obj: any;
  try {
    obj = JSON.parse(match[0]);
  } catch {
    return null;
  }
  const raw = obj?.scores;
  if (!raw || typeof raw !== 'object') return null;
  const scores = {} as Record<RubricId, number>;
  for (const r of RUBRIC) {
    const v = Number(raw[r.id]);
    if (!Number.isFinite(v)) return null;
    scores[r.id] = Math.min(5, Math.max(1, Math.round(v)));
  }
  const list = (x: unknown) => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).slice(0, 5) : []);
  return {
    scores,
    strengths: list(obj.strengths),
    improvements: list(obj.improvements),
    next_question: typeof obj.next_question === 'string' ? obj.next_question.slice(0, 300) : undefined,
  };
}

export interface GymProgress {
  count: number;
  criteria: { id: RubricId; label: string; firstAvg: number | null; recentAvg: number | null; delta: number | null }[];
  overallSeries: { date: string; overall: number; level: GymLevel }[];
  /** Explained only when there are enough assessments to compare. */
  trendNote: string;
}

/** Compares the first 5 vs the most recent 5 assessments, per criterion. */
export function summarizeProgress(history: ThinkingAssessment[]): GymProgress {
  const sorted = [...history].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);
  const enough = sorted.length >= 6;
  const first = sorted.slice(0, 5);
  const recent = sorted.slice(-5);
  const criteria = RUBRIC.map((r) => {
    const firstAvg = enough ? avg(first.map((a) => a.scores[r.id])) : null;
    const recentAvg = avg(recent.map((a) => a.scores[r.id]));
    return {
      id: r.id,
      label: r.label,
      firstAvg,
      recentAvg,
      delta: firstAvg !== null && recentAvg !== null ? Math.round((recentAvg - firstAvg) * 10) / 10 : null,
    };
  });
  return {
    count: sorted.length,
    criteria,
    overallSeries: sorted.map((a) => ({ date: a.created_at.slice(0, 10), overall: a.overall, level: a.level })),
    trendNote: enough
      ? 'Change = average of your 5 most recent exercises minus your first 5.'
      : `Complete ${6 - sorted.length} more exercise${6 - sorted.length === 1 ? '' : 's'} to see how your reasoning is changing.`,
  };
}
