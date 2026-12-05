import React, { useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Dumbbell, Shuffle, Send, Square, Trash2, TrendingUp } from 'lucide-react';
import { db } from '../../db';
import {
  GYM_TYPE_LABEL,
  LEVEL_LABEL,
  RUBRIC,
  pickExercise,
  recommendedLevel,
  summarizeProgress,
  type GymExercise,
  type GymLevel,
  type GymType,
  type RubricId,
  type ThinkingAssessment,
} from '../../lib/jarvis/thinkingGym';
import { deleteAssessment, evaluateGymAnswer, saveSelfAssessment } from '../../services/jarvis/jarvisService';
import { jx } from './jarvisUi';

const ScoreBar: React.FC<{ label: string; value: number }> = ({ label, value }) => (
  <div className="flex items-center gap-2">
    <span className="w-40 shrink-0 text-xs text-slate-300">{label}</span>
    <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden" role="img" aria-label={`${label}: ${value} of 5`}>
      <div className="h-full bg-amber-400" style={{ width: `${(value / 5) * 100}%` }} />
    </div>
    <span className="w-6 text-right text-xs tabular-nums text-slate-300">{value}</span>
  </div>
);

/** Thinking Gym: practise reasoning, get rubric feedback, track change from real assessments. */
export const GymView: React.FC = () => {
  const stored = useLiveQuery(() => db.thinking_assessments.toArray(), []);
  const history = useMemo(() => stored ?? [], [stored]);
  const [level, setLevel] = useState<GymLevel | 'auto'>('auto');
  const [type, setType] = useState<GymType | 'any'>('any');
  const [exercise, setExercise] = useState<GymExercise | null>(null);
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ThinkingAssessment | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selfScores, setSelfScores] = useState<Record<RubricId, number> | null>(null);
  const [selfNote, setSelfNote] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  const recommended = recommendedLevel(history);
  const progress = useMemo(() => summarizeProgress(history), [history]);
  const effectiveLevel = level === 'auto' ? recommended : level;

  const newExercise = () => {
    setExercise(pickExercise(history, { level: effectiveLevel, type: type === 'any' ? undefined : type }));
    setAnswer('');
    setResult(null);
    setNotice(null);
    setSelfScores(null);
  };

  const evaluate = async () => {
    if (!exercise || answer.trim().length < 40) return;
    setBusy(true);
    setNotice(null);
    abortRef.current = new AbortController();
    const res = await evaluateGymAnswer(exercise, answer, abortRef.current.signal);
    abortRef.current = null;
    setBusy(false);
    if (res.ok) {
      setResult(res.assessment);
    } else {
      setNotice(res.message);
      if (res.reason !== 'cancelled') setSelfScores(Object.fromEntries(RUBRIC.map((r) => [r.id, 3])) as Record<RubricId, number>);
    }
  };

  const saveSelf = async () => {
    if (!exercise || !selfScores) return;
    setResult(await saveSelfAssessment(exercise, answer, selfScores, selfNote));
    setSelfScores(null);
    setNotice(null);
  };

  return (
    <div className="space-y-4">
      <section aria-labelledby="jx-gym" className={jx.card}>
        <h2 id="jx-gym" className={`${jx.h2} flex items-center gap-2`}>
          <Dumbbell className="h-4 w-4 text-amber-300" /> Thinking Gym
        </h2>
        <p className={`${jx.muted} mt-1`}>
          Practise reasoning on real engineering and decision problems. Feedback scores your process — clarity, assumptions, evidence, logic,
          alternatives, creativity and practicality — not just the final answer.
        </p>

        <div className="mt-3 flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="gym-level" className={jx.label}>Difficulty</label>
            <select id="gym-level" value={level} onChange={(e) => setLevel(e.target.value === 'auto' ? 'auto' : (Number(e.target.value) as GymLevel))} className={`${jx.input} mt-1 w-auto`}>
              <option value="auto">Adaptive ({LEVEL_LABEL[recommended]})</option>
              {([1, 2, 3, 4] as GymLevel[]).map((l) => (
                <option key={l} value={l}>{LEVEL_LABEL[l]}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="gym-type" className={jx.label}>Exercise type</label>
            <select id="gym-type" value={type} onChange={(e) => setType(e.target.value as GymType | 'any')} className={`${jx.input} mt-1 w-auto`}>
              <option value="any">Any</option>
              {(Object.keys(GYM_TYPE_LABEL) as GymType[]).map((t) => (
                <option key={t} value={t}>{GYM_TYPE_LABEL[t]}</option>
              ))}
            </select>
          </div>
          <button type="button" className={jx.btnPrimary} onClick={newExercise}>
            <Shuffle className="h-3.5 w-3.5" /> {exercise ? 'New exercise' : 'Start an exercise'}
          </button>
        </div>
      </section>

      {exercise && (
        <section aria-labelledby="jx-ex" className={jx.card}>
          <div className="text-[11px] text-amber-300 font-mono">
            {GYM_TYPE_LABEL[exercise.type]} · {LEVEL_LABEL[exercise.level]}
          </div>
          <h3 id="jx-ex" className="mt-1 text-base font-semibold text-slate-100">{exercise.title}</h3>
          <p className={`${jx.body} mt-1`}>{exercise.prompt}</p>

          {!result && (
            <>
              <label htmlFor="gym-answer" className={`${jx.label} block mt-4`}>Your reasoning</label>
              <textarea
                id="gym-answer"
                rows={8}
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder="Think out loud: state assumptions, evidence, alternatives, and what you would test."
                aria-describedby="gym-answer-hint"
                className={`${jx.input} mt-1`}
              />
              <p id="gym-answer-hint" className="text-[11px] text-slate-500 mt-1">
                {answer.trim().length < 40 ? `Write at least 40 characters (${answer.trim().length}/40).` : `${answer.trim().split(/\s+/).length} words`}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {busy ? (
                  <button type="button" className={jx.btnDanger} onClick={() => abortRef.current?.abort()}>
                    <Square className="h-3 w-3" /> Stop
                  </button>
                ) : (
                  <button type="button" className={jx.btnPrimary} onClick={evaluate} disabled={answer.trim().length < 40}>
                    <Send className="h-3.5 w-3.5" /> Get feedback
                  </button>
                )}
                {!busy && !selfScores && answer.trim().length >= 40 && (
                  <button type="button" className={jx.btn} onClick={() => setSelfScores(Object.fromEntries(RUBRIC.map((r) => [r.id, 3])) as Record<RubricId, number>)}>
                    Score myself instead
                  </button>
                )}
              </div>
              <p role="status" aria-live="polite" className="mt-2 text-xs text-amber-200">
                {busy ? 'Evaluating your reasoning…' : notice}
              </p>

              {selfScores && (
                <fieldset className="mt-3 rounded-xl border border-white/10 p-3">
                  <legend className={`${jx.label} px-1`}>Self-assessment (1 = absent, 5 = excellent)</legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {RUBRIC.map((r) => (
                      <label key={r.id} className="flex items-center justify-between gap-2 text-xs text-slate-300">
                        <span title={r.describe}>{r.label}</span>
                        <select
                          value={selfScores[r.id]}
                          onChange={(e) => setSelfScores({ ...selfScores, [r.id]: Number(e.target.value) })}
                          className="rounded-md border border-white/10 bg-[#0b1017] px-2 py-1 text-slate-100"
                        >
                          {[1, 2, 3, 4, 5].map((n) => (
                            <option key={n} value={n}>{n}</option>
                          ))}
                        </select>
                      </label>
                    ))}
                  </div>
                  <label htmlFor="gym-self-note" className={`${jx.label} block mt-3`}>What would you improve next time?</label>
                  <input id="gym-self-note" value={selfNote} onChange={(e) => setSelfNote(e.target.value)} className={`${jx.input} mt-1`} />
                  <button type="button" className={`${jx.btnPrimary} mt-3`} onClick={saveSelf}>Save self-assessment</button>
                </fieldset>
              )}
            </>
          )}

          {result && (
            <div className="mt-4 space-y-3">
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-semibold text-slate-100 tabular-nums">{result.overall}</span>
                <span className="text-xs text-slate-400">/ 5 · {result.evaluator === 'ai' ? `evaluated by ${result.provider || 'AI'}` : 'self-assessed'}</span>
              </div>
              <div className="space-y-1.5">
                {RUBRIC.map((r) => (
                  <ScoreBar key={r.id} label={r.label} value={result.scores[r.id]} />
                ))}
              </div>
              {result.strengths.length > 0 && (
                <div>
                  <div className={jx.label}>Strengths</div>
                  <ul className="mt-1 space-y-0.5">{result.strengths.map((s) => <li key={s} className={jx.body}>+ {s}</li>)}</ul>
                </div>
              )}
              {result.improvements.length > 0 && (
                <div>
                  <div className={jx.label}>To improve</div>
                  <ul className="mt-1 space-y-0.5">{result.improvements.map((s) => <li key={s} className={jx.body}>→ {s}</li>)}</ul>
                </div>
              )}
              {result.next_question && (
                <p className="rounded-xl border border-amber-400/20 bg-amber-500/5 p-3 text-sm text-amber-100">
                  A sharper question to ask yourself: {result.next_question}
                </p>
              )}
              <button type="button" className={jx.btnPrimary} onClick={newExercise}>Next exercise</button>
            </div>
          )}
        </section>
      )}

      <section aria-labelledby="jx-gym-progress" className={jx.card}>
        <h3 id="jx-gym-progress" className={`${jx.h2} flex items-center gap-2`}>
          <TrendingUp className="h-4 w-4 text-sky-300" /> Your reasoning over time
        </h3>
        <p className={`${jx.muted} mt-1`}>
          {progress.count} exercise{progress.count === 1 ? '' : 's'} completed. {progress.trendNote}
        </p>
        {progress.count > 0 && (
          <table className="mt-3 w-full text-xs">
            <caption className="sr-only">Average score per criterion, first five versus most recent five exercises</caption>
            <thead>
              <tr className="text-left text-slate-400">
                <th scope="col" className="font-medium py-1">Criterion</th>
                <th scope="col" className="font-medium py-1 text-right">First 5</th>
                <th scope="col" className="font-medium py-1 text-right">Recent 5</th>
                <th scope="col" className="font-medium py-1 text-right">Change</th>
              </tr>
            </thead>
            <tbody>
              {progress.criteria.map((c) => (
                <tr key={c.id} className="border-t border-white/5 text-slate-200">
                  <th scope="row" className="font-normal py-1 text-left">{c.label}</th>
                  <td className="py-1 text-right tabular-nums">{c.firstAvg ?? '—'}</td>
                  <td className="py-1 text-right tabular-nums">{c.recentAvg ?? '—'}</td>
                  <td className={`py-1 text-right tabular-nums ${c.delta && c.delta > 0 ? 'text-emerald-300' : c.delta && c.delta < 0 ? 'text-rose-300' : ''}`}>
                    {c.delta === null ? '—' : c.delta > 0 ? `+${c.delta}` : c.delta}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {history.length > 0 && (
          <ul className="mt-3 divide-y divide-white/5">
            {[...history].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 8).map((h) => (
              <li key={h.id} className="flex items-center justify-between gap-2 py-1.5 text-xs text-slate-300">
                <span className="truncate">
                  {h.created_at.slice(0, 10)} · {GYM_TYPE_LABEL[h.type]} · {LEVEL_LABEL[h.level]} · <strong className="text-slate-100">{h.overall}</strong>
                  {h.evaluator === 'self' && <span className="text-slate-500"> (self)</span>}
                </span>
                <button type="button" onClick={() => deleteAssessment(h.id)} className="p-1 rounded hover:bg-white/10 text-slate-400 cursor-pointer" aria-label={`Delete assessment from ${h.created_at.slice(0, 10)}`}>
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
