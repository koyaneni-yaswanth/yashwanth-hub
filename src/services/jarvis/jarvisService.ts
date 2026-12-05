/**
 * JARVIS data access: loads real records for the evidence engine, stores Thinking Gym
 * assessments, and evaluates gym answers through the existing AI gateway.
 * Every action that changes data is written to the companion timeline (audit log).
 */
import { db } from '../../db';
import { generateId, getTodayISO } from '../../lib/utils';
import type { EvidenceInput } from '../../lib/jarvis/evidence';
import {
  buildEvaluationPrompt,
  overallScore,
  parseEvaluation,
  type GymExercise,
  type RubricId,
  type ThinkingAssessment,
} from '../../lib/jarvis/thinkingGym';
import { AIGateway } from '../ai/aiGateway';

const safe = <T,>(p: Promise<T[]>): Promise<T[]> => p.catch(() => [] as T[]);

/** Loads every record the evidence engine needs from the local database. */
export async function loadEvidenceInput(today: string = getTodayISO()): Promise<EvidenceInput> {
  const [tasks, taskEvents, goals, milestones, habits, habitLogs, focusSessions, notes, events, projects] = await Promise.all([
    safe(db.tasks.toArray()),
    safe(db.task_events.toArray()),
    safe(db.goals.toArray()),
    safe(db.goal_milestones.toArray()),
    safe(db.habits.toArray()),
    safe(db.habit_logs.toArray()),
    safe(db.focus_sessions.toArray()),
    safe(db.notes.toArray()),
    safe(db.events.toArray()),
    safe(db.projects.toArray()),
  ]);
  return { today, tasks, taskEvents, goals, milestones, habits, habitLogs, focusSessions, notes, events, projects };
}

async function audit(title: string, summary: string, metadata: Record<string, unknown> = {}) {
  const now = new Date().toISOString();
  await db.companion_timeline
    .put({
      id: generateId(),
      kind: 'ai_inference',
      source: 'jarvis',
      title,
      summary,
      importance: 'low',
      status: 'recorded',
      metadata,
      created_at: now,
      updated_at: now,
    } as any)
    .catch(() => {});
}

export type GymEvaluationResult =
  | { ok: true; assessment: ThinkingAssessment }
  | { ok: false; reason: 'no_provider' | 'unparseable' | 'cancelled'; message: string };

/** Asks the configured AI provider to score the reasoning with the rubric, then stores the result. */
export async function evaluateGymAnswer(ex: GymExercise, answer: string, signal?: AbortSignal): Promise<GymEvaluationResult> {
  let text = '';
  let provider = '';
  try {
    const res = await AIGateway.streamPrompt(
      buildEvaluationPrompt(ex, answer),
      { mode: 'personal', provider: 'auto', complexity: 'moderate', routeCategory: 'REASONING', signal } as any,
      { onToken: () => {} }
    );
    text = res.text;
    provider = res.provider;
  } catch (err: any) {
    if (signal?.aborted || err?.name === 'AbortError') return { ok: false, reason: 'cancelled', message: 'Evaluation stopped.' };
    return {
      ok: false,
      reason: 'no_provider',
      message: 'No AI provider answered. Sign in and connect a provider (or start the local Ollama agent), or score yourself with the rubric.',
    };
  }
  // The gateway's offline fallback is not an evaluator, whatever text it returns.
  if (!provider || /local_heuristic|jarvis-offline|offline/i.test(provider)) {
    return {
      ok: false,
      reason: 'no_provider',
      message:
        'No AI provider is available (sign in and connect one, or start the local Ollama agent), so there is no real evaluation. Score yourself with the rubric below.',
    };
  }
  const parsed = parseEvaluation(text);
  if (!parsed) {
    return { ok: false, reason: 'unparseable', message: 'The AI reply could not be read as a rubric score. Try again, or score yourself.' };
  }
  const assessment: ThinkingAssessment = {
    id: generateId(),
    exercise_id: ex.id,
    type: ex.type,
    level: ex.level,
    answer: answer.slice(0, 8000),
    ...parsed,
    overall: overallScore(parsed.scores),
    evaluator: 'ai',
    provider,
    created_at: new Date().toISOString(),
  };
  await db.thinking_assessments.put(assessment);
  await audit('Thinking Gym exercise evaluated', `${ex.title} — overall ${assessment.overall}/5`, { exerciseId: ex.id, provider });
  return { ok: true, assessment };
}

/** Stores a self-assessment when no AI evaluator is available. */
export async function saveSelfAssessment(ex: GymExercise, answer: string, scores: Record<RubricId, number>, note: string): Promise<ThinkingAssessment> {
  const assessment: ThinkingAssessment = {
    id: generateId(),
    exercise_id: ex.id,
    type: ex.type,
    level: ex.level,
    answer: answer.slice(0, 8000),
    scores,
    overall: overallScore(scores),
    strengths: [],
    improvements: note.trim() ? [note.trim().slice(0, 500)] : [],
    evaluator: 'self',
    created_at: new Date().toISOString(),
  };
  await db.thinking_assessments.put(assessment);
  await audit('Thinking Gym self-assessment saved', `${ex.title} — overall ${assessment.overall}/5`, { exerciseId: ex.id });
  return assessment;
}

export async function deleteAssessment(id: string): Promise<void> {
  await db.thinking_assessments.delete(id);
  await audit('Thinking Gym assessment deleted', id);
}
