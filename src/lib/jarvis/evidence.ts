/**
 * JARVIS evidence engine — daily briefing, evening review, weekly intelligence and early
 * warnings, computed ONLY from stored records. Nothing here guesses what the user did:
 * every number has a written formula and the records behind it.
 *
 * Pure (type-only imports + pure date helpers) so it is unit-tested in Node.
 */
import type { EventItem, FocusSession, Goal, GoalMilestone, Habit, HabitLog, Note, Project, Task } from '../../types';
import { addDays, weekStart } from '../habits.ts';

/** One change in a task's life, recorded locally by TaskService. */
export interface TaskEvent {
  id: string;
  task_id: string;
  task_text: string;
  kind: 'created' | 'rescheduled' | 'completed' | 'reopened' | 'deleted';
  /** Previous due date (rescheduled). */
  from?: string;
  /** New due date (rescheduled). */
  to?: string;
  at: string; // ISO
}

export interface EvidenceInput {
  today: string; // YYYY-MM-DD (local)
  tasks: Task[];
  taskEvents: TaskEvent[];
  goals: Goal[];
  milestones: GoalMilestone[];
  habits: Habit[];
  habitLogs: HabitLog[];
  focusSessions: FocusSession[];
  notes: Note[];
  events: EventItem[];
  projects: Project[];
}

export interface Metric {
  label: string;
  value: string;
  formula: string;
  evidence: string[];
}

const PRIORITY_WEIGHT: Record<string, number> = { urgent: 4, high: 3, medium: 2, low: 1 };
const dayOf = (iso?: string) => (iso ? iso.slice(0, 10) : '');
const due = (t: Task) => (t.due_date ? t.due_date.slice(0, 10) : '');

// ── Early warnings ───────────────────────────────────────────────────────────

export interface Postponement {
  taskId: string;
  text: string;
  times: number;
  firstDue?: string;
  currentDue?: string;
}

/** Open tasks whose due date was moved LATER at least `minTimes` times. */
export function findRepeatedPostponements(input: Pick<EvidenceInput, 'tasks' | 'taskEvents'>, minTimes = 2): Postponement[] {
  const open = new Map(input.tasks.filter((t) => !t.done).map((t) => [t.id, t]));
  const byTask = new Map<string, TaskEvent[]>();
  for (const e of input.taskEvents) {
    if (e.kind !== 'rescheduled' || !e.from || !e.to || e.to <= e.from) continue;
    if (!open.has(e.task_id)) continue;
    byTask.set(e.task_id, [...(byTask.get(e.task_id) || []), e]);
  }
  const out: Postponement[] = [];
  for (const [taskId, evs] of byTask) {
    if (evs.length < minTimes) continue;
    const sorted = [...evs].sort((a, b) => a.at.localeCompare(b.at));
    const t = open.get(taskId)!;
    out.push({ taskId, text: t.text, times: evs.length, firstDue: sorted[0].from, currentDue: due(t) || sorted.at(-1)?.to });
  }
  return out.sort((a, b) => b.times - a.times);
}

export interface NeglectedProject {
  projectId: string;
  title: string;
  lastActivity: string | null;
  daysSince: number | null;
  lastActivitySource: string;
}

/** Active projects with no task, focus or note activity for `thresholdDays` days. */
export function findNeglectedProjects(input: EvidenceInput, thresholdDays = 14): NeglectedProject[] {
  const out: NeglectedProject[] = [];
  for (const p of input.projects) {
    if (p.status !== 'active') continue;
    const candidates: { at: string; source: string }[] = [];
    const projectTasks = input.tasks.filter((t) => t.project_id === p.id);
    const taskIds = new Set(projectTasks.map((t) => t.id));
    for (const t of projectTasks) candidates.push({ at: t.updated_at, source: `task "${t.text}"` });
    for (const e of input.taskEvents) if (taskIds.has(e.task_id)) candidates.push({ at: e.at, source: `task "${e.task_text}" ${e.kind}` });
    for (const f of input.focusSessions) {
      if (f.task_id && taskIds.has(f.task_id)) candidates.push({ at: f.ended_at || f.started_at, source: `focus session "${f.label}"` });
    }
    for (const n of input.notes) if (n.project_id === p.id) candidates.push({ at: n.updated_at, source: `note "${n.title}"` });
    const latest = candidates.filter((c) => c.at).sort((a, b) => b.at.localeCompare(a.at))[0];
    const lastDay = latest ? dayOf(latest.at) : null;
    const daysSince = lastDay ? Math.round((Date.parse(input.today) - Date.parse(lastDay)) / 86_400_000) : null;
    if (daysSince === null || daysSince >= thresholdDays) {
      out.push({
        projectId: p.id,
        title: p.title,
        lastActivity: lastDay,
        daysSince,
        lastActivitySource: latest ? latest.source : 'no linked tasks, focus sessions or notes',
      });
    }
  }
  return out.sort((a, b) => (b.daysSince ?? 9999) - (a.daysSince ?? 9999));
}

export const LOAD_LIMITS = { activeGoals: 3, highPriorityOpen: 6, dueNext7Days: 12 } as const;

export interface LoadAssessment {
  overcommitted: boolean;
  reasons: string[];
  activeGoals: number;
  highPriorityOpen: number;
  dueNext7Days: number;
  formula: string;
}

/** Overcommitment check with explicit, documented thresholds. */
export function assessLoad(input: EvidenceInput): LoadAssessment {
  const open = input.tasks.filter((t) => !t.done);
  const activeGoals = input.goals.filter((g) => g.status === 'active').length;
  const highPriorityOpen = open.filter((t) => t.priority === 'urgent' || t.priority === 'high').length;
  const horizon = addDays(input.today, 7);
  const dueNext7Days = open.filter((t) => due(t) && due(t) <= horizon).length;
  const reasons: string[] = [];
  if (activeGoals > LOAD_LIMITS.activeGoals) reasons.push(`${activeGoals} active goals (more than ${LOAD_LIMITS.activeGoals} splits focus)`);
  if (highPriorityOpen > LOAD_LIMITS.highPriorityOpen) reasons.push(`${highPriorityOpen} open urgent/high tasks (limit ${LOAD_LIMITS.highPriorityOpen})`);
  if (dueNext7Days > LOAD_LIMITS.dueNext7Days) reasons.push(`${dueNext7Days} tasks due within 7 days, including overdue (limit ${LOAD_LIMITS.dueNext7Days})`);
  return {
    overcommitted: reasons.length > 0,
    reasons,
    activeGoals,
    highPriorityOpen,
    dueNext7Days,
    formula: `Overcommitted when active goals > ${LOAD_LIMITS.activeGoals}, open urgent/high tasks > ${LOAD_LIMITS.highPriorityOpen}, or tasks due in the next 7 days (incl. overdue) > ${LOAD_LIMITS.dueNext7Days}.`,
  };
}

// ── Morning briefing ─────────────────────────────────────────────────────────

export interface MorningBriefing {
  date: string;
  objective: { text: string; reason: string } | null;
  priorities: { text: string; reason: string; taskId?: string }[];
  deadlines: { text: string; date: string; kind: 'task' | 'goal' }[];
  todaysEvents: { title: string; time: string }[];
  obstacles: string[];
  focusBlock: { start: string; end: string; basis: string } | null;
  isEmpty: boolean;
}

function scoreTask(t: Task, today: string, activeGoalAreas: Set<string>): { score: number; reason: string } {
  const d = due(t);
  let score = (PRIORITY_WEIGHT[t.priority] || 2) * 10;
  const reasons: string[] = [t.priority];
  if (d && d < today) { score += 25; reasons.push(`overdue since ${d}`); }
  else if (d === today) { score += 20; reasons.push('due today'); }
  else if (d && d <= addDays(today, 3)) { score += 10; reasons.push(`due ${d}`); }
  if (t.starred) { score += 8; reasons.push('starred'); }
  if (activeGoalAreas.has(t.area)) { score += 5; reasons.push(`supports a ${t.area} goal`); }
  if (t.blocked_by && t.blocked_by.length > 0) { score -= 30; reasons.push('blocked'); }
  return { score, reason: reasons.join(', ') };
}

const toMinutes = (hhmm?: string) => {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(hhmm)) return null;
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
const fmt = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

/** First gap of at least `minLen` minutes between 09:00 and 18:00 not covered by today's timed events. */
export function findFocusBlock(events: EventItem[], today: string, minLen = 90): MorningBriefing['focusBlock'] {
  const busy = events
    .filter((e) => e.date?.slice(0, 10) === today)
    .map((e) => {
      const s = toMinutes(e.start_time);
      if (s === null) return null;
      return [s, toMinutes(e.end_time) ?? s + 60] as [number, number];
    })
    .filter((x): x is [number, number] => x !== null)
    .sort((a, b) => a[0] - b[0]);
  const timedCount = busy.length;
  let cursor = 9 * 60;
  for (const [s, e] of busy) {
    if (s - cursor >= minLen) break;
    cursor = Math.max(cursor, e);
  }
  if (cursor + minLen > 18 * 60) return null;
  return {
    start: fmt(cursor),
    end: fmt(cursor + minLen),
    basis: timedCount > 0 ? `first free ${minLen}-minute gap around ${timedCount} timed event(s) today` : 'no timed events found today — default morning block',
  };
}

export function buildMorningBriefing(input: EvidenceInput): MorningBriefing {
  const { today } = input;
  const activeGoals = input.goals.filter((g) => g.status === 'active');
  const activeGoalAreas = new Set(activeGoals.map((g) => g.area));
  const ranked = input.tasks
    .filter((t) => !t.done)
    .map((t) => ({ t, ...scoreTask(t, today, activeGoalAreas) }))
    .sort((a, b) => b.score - a.score);

  const thisWeek = weekStart(today);
  const weekMilestone = input.milestones.find(
    (m) => !m.done && m.week_start === thisWeek && activeGoals.some((g) => g.id === m.goal_id)
  );

  let objective: MorningBriefing['objective'] = null;
  if (ranked[0] && ranked[0].score >= 40) objective = { text: ranked[0].t.text, reason: ranked[0].reason };
  else if (weekMilestone) {
    const g = activeGoals.find((x) => x.id === weekMilestone.goal_id);
    objective = { text: weekMilestone.title, reason: `this week's milestone for "${g?.title ?? 'a goal'}"` };
  } else if (ranked[0]) objective = { text: ranked[0].t.text, reason: ranked[0].reason };

  const priorities = ranked
    .filter((r) => r.t.text !== objective?.text)
    .slice(0, 3)
    .map((r) => ({ text: r.t.text, reason: r.reason, taskId: r.t.id }));

  const horizon = addDays(today, 7);
  const deadlines: MorningBriefing['deadlines'] = [
    ...input.tasks.filter((t) => !t.done && due(t) && due(t) >= today && due(t) <= horizon).map((t) => ({ text: t.text, date: due(t), kind: 'task' as const })),
    ...activeGoals.filter((g) => g.target_date && g.target_date >= today && g.target_date <= addDays(today, 14)).map((g) => ({ text: g.title, date: g.target_date!, kind: 'goal' as const })),
  ].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 8);

  const todaysEvents = input.events
    .filter((e) => e.date?.slice(0, 10) === today)
    .sort((a, b) => (a.start_time || '99').localeCompare(b.start_time || '99'))
    .map((e) => ({ title: e.title, time: e.start_time ? `${e.start_time}${e.end_time ? `–${e.end_time}` : ''}` : 'all day' }));

  const obstacles: string[] = [];
  const overdue = input.tasks.filter((t) => !t.done && due(t) && due(t) < today);
  if (overdue.length) obstacles.push(`${overdue.length} overdue task${overdue.length === 1 ? '' : 's'}`);
  for (const p of findRepeatedPostponements(input).slice(0, 2)) obstacles.push(`"${p.text}" has been pushed back ${p.times} times`);
  const load = assessLoad(input);
  if (load.overcommitted) obstacles.push(`Possible overcommitment: ${load.reasons.join('; ')}`);
  const timed = input.events.filter((e) => e.date?.slice(0, 10) === today && toMinutes(e.start_time) !== null);
  for (let i = 0; i < timed.length; i++) {
    for (let j = i + 1; j < timed.length; j++) {
      const a = timed[i], b = timed[j];
      const as = toMinutes(a.start_time)!, ae = toMinutes(a.end_time) ?? as + 60;
      const bs = toMinutes(b.start_time)!, be = toMinutes(b.end_time) ?? bs + 60;
      if (as < be && bs < ae) obstacles.push(`Calendar conflict: "${a.title}" overlaps "${b.title}"`);
    }
  }

  return {
    date: today,
    objective,
    priorities,
    deadlines,
    todaysEvents,
    obstacles,
    focusBlock: findFocusBlock(input.events, today),
    isEmpty: input.tasks.length === 0 && input.goals.length === 0 && input.events.length === 0,
  };
}

// ── Evening review ───────────────────────────────────────────────────────────

export interface EveningReview {
  date: string;
  completed: string[];
  postponed: { text: string; to?: string }[];
  focusMinutes: number;
  focusSessions: number;
  distractions: string[];
  habitsDone: string[];
  habitsOpen: string[];
  journalToday: { title: string; kind: string }[];
  /** Questions only the user can answer — JARVIS never fills these in. */
  openQuestions: string[];
}

export function buildEveningReview(input: EvidenceInput): EveningReview {
  const { today } = input;
  const completedIds = new Set(input.taskEvents.filter((e) => e.kind === 'completed' && dayOf(e.at) === today).map((e) => e.task_id));
  const completed = [
    ...new Set([
      ...input.taskEvents.filter((e) => completedIds.has(e.task_id) && e.kind === 'completed').map((e) => e.task_text),
      ...input.tasks.filter((t) => t.done && dayOf(t.updated_at) === today).map((t) => t.text),
    ]),
  ];
  const postponed = input.taskEvents
    .filter((e) => e.kind === 'rescheduled' && dayOf(e.at) === today && e.from && e.to && e.to > e.from)
    .map((e) => ({ text: e.task_text, to: e.to }));
  const sessions = input.focusSessions.filter((f) => f.date === today && f.ended_at);
  const loggedToday = new Set(input.habitLogs.filter((l) => l.date === today).map((l) => l.habit_id));
  const activeHabits = input.habits.filter((h) => !h.archived);
  return {
    date: today,
    completed,
    postponed,
    focusMinutes: sessions.reduce((s, f) => s + (f.actual_minutes || 0), 0),
    focusSessions: sessions.length,
    distractions: sessions.flatMap((f) => (f.distractions || []).map((d) => d.text)).slice(0, 8),
    habitsDone: activeHabits.filter((h) => loggedToday.has(h.id)).map((h) => h.title),
    habitsOpen: activeHabits.filter((h) => !loggedToday.has(h.id)).map((h) => h.title),
    journalToday: input.notes.filter((n) => dayOf(n.created_at) === today).map((n) => ({ title: n.title, kind: n.kind || 'note' })),
    openQuestions: ['What did you learn today?', 'What distracted you most?', 'What should change tomorrow?'],
  };
}

// ── Weekly intelligence ──────────────────────────────────────────────────────

export interface WeeklyReport {
  weekStart: string;
  weekEnd: string;
  metrics: Metric[];
  goals: { title: string; plannedThisWeek: number; doneThisWeek: number; overallPct: number }[];
  completed: string[];
  missed: string[];
  focusByArea: { area: string; minutes: number }[];
  bottlenecks: Postponement[];
  decisions: string[];
  lessons: string[];
  nextWeekPriorities: { text: string; reason: string }[];
  notMeasured: string[];
}

export function buildWeeklyReport(input: EvidenceInput, weekOf: string = input.today): WeeklyReport {
  const start = weekStart(weekOf);
  const end = addDays(start, 6);
  const inWeek = (day: string) => day >= start && day <= end;

  const completedEvents = input.taskEvents.filter((e) => e.kind === 'completed' && inWeek(dayOf(e.at)));
  const completedFromTasks = input.tasks.filter((t) => t.done && inWeek(dayOf(t.updated_at)));
  const completed = [...new Set([...completedEvents.map((e) => e.task_text), ...completedFromTasks.map((t) => t.text)])];

  const lastDay = end < input.today ? end : addDays(input.today, -1);
  const dueInWeek = input.tasks.filter((t) => due(t) && inWeek(due(t)));
  const missed = dueInWeek.filter((t) => !t.done && due(t) <= lastDay).map((t) => `${t.text} (due ${due(t)})`);
  const dueDoneOnTime = dueInWeek.filter((t) => t.done).length;

  const activeGoals = input.goals.filter((g) => g.status !== 'paused');
  const goals = activeGoals.map((g) => {
    const ms = input.milestones.filter((m) => m.goal_id === g.id);
    const week = ms.filter((m) => m.week_start === start);
    return {
      title: g.title,
      plannedThisWeek: week.length,
      doneThisWeek: week.filter((m) => m.done).length,
      overallPct: ms.length ? Math.round((ms.filter((m) => m.done).length / ms.length) * 100) : 0,
    };
  });

  const taskArea = new Map(input.tasks.map((t) => [t.id, t.area]));
  const goalArea = new Map(input.goals.map((g) => [g.id, g.area]));
  const focusMap = new Map<string, number>();
  const weekSessions = input.focusSessions.filter((f) => inWeek(f.date) && f.ended_at);
  for (const f of weekSessions) {
    const area = (f.task_id && taskArea.get(f.task_id)) || (f.goal_id && goalArea.get(f.goal_id)) || 'Unlinked';
    focusMap.set(area, (focusMap.get(area) || 0) + (f.actual_minutes || 0));
  }
  const focusByArea = [...focusMap.entries()].map(([area, minutes]) => ({ area, minutes })).sort((a, b) => b.minutes - a.minutes);
  const focusTotal = focusByArea.reduce((s, x) => s + x.minutes, 0);

  const weekNotes = input.notes.filter((n) => inWeek(dayOf(n.created_at)));
  const decisions = weekNotes.filter((n) => n.kind === 'decision').map((n) => n.title);
  const lessons = weekNotes.filter((n) => n.kind === 'lesson' || n.kind === 'reflection').map((n) => n.title);

  const habitDays = new Map<string, number>();
  for (const l of input.habitLogs) if (inWeek(l.date)) habitDays.set(l.habit_id, (habitDays.get(l.habit_id) || 0) + 1);
  const activeHabits = input.habits.filter((h) => !h.archived);
  const habitsOnTarget = activeHabits.filter((h) => (habitDays.get(h.id) || 0) >= Math.min(h.weekly_target, 7)).length;

  const plannedMs = goals.reduce((s, g) => s + g.plannedThisWeek, 0);
  const doneMs = goals.reduce((s, g) => s + g.doneThisWeek, 0);

  const metrics: Metric[] = [
    {
      label: 'Tasks completed',
      value: String(completed.length),
      formula: 'Distinct tasks marked done during the week (task events + task records updated as done this week).',
      evidence: completed.slice(0, 10),
    },
    {
      label: 'Commitments kept',
      value: dueInWeek.length ? `${dueDoneOnTime}/${dueInWeek.length}` : 'none due',
      formula: 'Tasks due this week that are done ÷ all tasks due this week.',
      evidence: dueInWeek.map((t) => `${t.done ? '✓' : '✗'} ${t.text} (${due(t)})`).slice(0, 10),
    },
    {
      label: 'Weekly milestones',
      value: plannedMs ? `${doneMs}/${plannedMs}` : 'none planned',
      formula: 'Goal milestones scheduled for this week that are done ÷ all milestones scheduled for this week.',
      evidence: goals.filter((g) => g.plannedThisWeek > 0).map((g) => `${g.title}: ${g.doneThisWeek}/${g.plannedThisWeek}`),
    },
    {
      label: 'Focused time',
      value: `${Math.round(focusTotal / 6) / 10} h`,
      formula: 'Sum of actual minutes in finished focus sessions this week.',
      evidence: focusByArea.map((f) => `${f.area}: ${f.minutes} min`),
    },
    {
      label: 'Habits on target',
      value: activeHabits.length ? `${habitsOnTarget}/${activeHabits.length}` : 'no habits',
      formula: 'Habits whose check-ins this week reached their weekly target ÷ active habits.',
      evidence: activeHabits.map((h) => `${h.title}: ${habitDays.get(h.id) || 0}/${Math.min(h.weekly_target, 7)}`),
    },
  ];

  const nextWeek = addDays(start, 7);
  const nextWeekPriorities: WeeklyReport['nextWeekPriorities'] = [];
  for (const m of input.milestones.filter((x) => !x.done && x.week_start === nextWeek)) {
    const g = input.goals.find((x) => x.id === m.goal_id);
    if (g?.status === 'active') nextWeekPriorities.push({ text: m.title, reason: `planned milestone for "${g.title}"` });
  }
  for (const t of input.tasks.filter((x) => !x.done && due(x) && due(x) < nextWeek).sort((a, b) => (PRIORITY_WEIGHT[b.priority] || 0) - (PRIORITY_WEIGHT[a.priority] || 0))) {
    if (nextWeekPriorities.length >= 3) break;
    nextWeekPriorities.push({ text: t.text, reason: `${t.priority} priority, due ${due(t)}` });
  }

  return {
    weekStart: start,
    weekEnd: end,
    metrics,
    goals,
    completed,
    missed,
    focusByArea,
    bottlenecks: findRepeatedPostponements(input),
    decisions,
    lessons,
    nextWeekPriorities: nextWeekPriorities.slice(0, 3),
    notMeasured: ['New opportunities (add them in a reflection or tell JARVIS)', 'Time spent outside focus sessions'],
  };
}

/** Compact text block of selected evidence for a conversation prompt. */
export function evidencePromptBlock(input: EvidenceInput, kinds: Array<'today' | 'postponements' | 'neglected' | 'load' | 'habits' | 'weekly'>): string {
  const lines: string[] = [];
  if (kinds.includes('today')) {
    const b = buildMorningBriefing(input);
    lines.push(`Today's top objective (computed): ${b.objective ? `${b.objective.text} — ${b.objective.reason}` : 'none'}`);
    if (b.priorities.length) lines.push(`Next priorities: ${b.priorities.map((p) => `${p.text} (${p.reason})`).join('; ')}`);
    if (b.todaysEvents.length) lines.push(`Today's events: ${b.todaysEvents.map((e) => `${e.time} ${e.title}`).join('; ')}`);
    if (b.focusBlock) lines.push(`Suggested focus block: ${b.focusBlock.start}–${b.focusBlock.end} (${b.focusBlock.basis})`);
  }
  if (kinds.includes('postponements')) {
    const ps = findRepeatedPostponements(input);
    lines.push(ps.length ? `Repeatedly postponed: ${ps.map((p) => `"${p.text}" ×${p.times}`).join('; ')}` : 'Repeatedly postponed: none recorded');
  }
  if (kinds.includes('neglected')) {
    const ns = findNeglectedProjects(input);
    if (ns.length) lines.push(`Projects with no activity for 14+ days: ${ns.map((n) => `${n.title} (${n.daysSince ?? 'no'} days)`).join('; ')}`);
  }
  if (kinds.includes('load')) {
    const l = assessLoad(input);
    lines.push(l.overcommitted ? `Load warning: ${l.reasons.join('; ')}` : `Load: ${l.activeGoals} active goals, ${l.highPriorityOpen} urgent/high open, ${l.dueNext7Days} due within 7 days`);
  }
  if (kinds.includes('habits')) {
    const r = buildEveningReview(input);
    lines.push(`Habits today: done ${r.habitsDone.join(', ') || 'none'}; open ${r.habitsOpen.join(', ') || 'none'}`);
  }
  if (kinds.includes('weekly')) {
    const w = buildWeeklyReport(input);
    lines.push(`This week (${w.weekStart}–${w.weekEnd}): ${w.metrics.map((m) => `${m.label} ${m.value}`).join('; ')}`);
    if (w.missed.length) lines.push(`Missed: ${w.missed.slice(0, 5).join('; ')}`);
  }
  return lines.length ? `EVIDENCE FROM RECORDS (computed, not guessed):\n${lines.map((l) => `- ${l}`).join('\n')}` : '';
}
