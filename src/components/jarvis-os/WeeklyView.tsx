import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, BarChart3, AlertTriangle, ArrowRightCircle } from 'lucide-react';
import { buildWeeklyReport, findNeglectedProjects, assessLoad, type WeeklyReport, type NeglectedProject, type LoadAssessment } from '../../lib/jarvis/evidence';
import { addDays, weekStart } from '../../lib/habits';
import { getTodayISO } from '../../lib/utils';
import { loadEvidenceInput } from '../../services/jarvis/jarvisService';
import { jx } from './jarvisUi';

interface WeeklyViewProps {
  onAskJarvis: (modeId: 'review', prompt?: string) => void;
}

/** Weekly intelligence report: every number shows its formula and the records behind it. */
export const WeeklyView: React.FC<WeeklyViewProps> = ({ onAskJarvis }) => {
  const thisWeek = weekStart(getTodayISO());
  const [week, setWeek] = useState(thisWeek);
  const [report, setReport] = useState<WeeklyReport | null>(null);
  const [neglected, setNeglected] = useState<NeglectedProject[]>([]);
  const [load, setLoad] = useState<LoadAssessment | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    loadEvidenceInput().then((input) => {
      if (!alive) return;
      setReport(buildWeeklyReport(input, week));
      setNeglected(findNeglectedProjects(input));
      setLoad(assessLoad(input));
    });
    return () => {
      alive = false;
    };
  }, [week]);

  if (!report || !load) return <div className="hub-skeleton h-64 rounded-2xl" aria-busy="true" />;

  return (
    <div className="space-y-4">
      <section aria-labelledby="jx-weekly" className={jx.card}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="jx-weekly" className={`${jx.h2} flex items-center gap-2`}>
            <BarChart3 className="h-4 w-4 text-amber-300" /> Weekly intelligence · {report.weekStart} → {report.weekEnd}
          </h2>
          <div className="flex items-center gap-1">
            <button type="button" className={jx.btn} onClick={() => setWeek(addDays(week, -7))} aria-label="Previous week">
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button type="button" className={jx.btn} onClick={() => setWeek(addDays(week, 7))} disabled={week >= thisWeek} aria-label="Next week">
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          {report.metrics.map((m) => (
            <div key={m.label} className={jx.cardTight}>
              <dt className="text-[11px] text-slate-400">{m.label}</dt>
              <dd className="mt-0.5 text-lg font-semibold text-slate-100 tabular-nums">{m.value}</dd>
              <button
                type="button"
                className="mt-1 text-[11px] text-amber-300 hover:underline cursor-pointer"
                aria-expanded={open === m.label}
                onClick={() => setOpen(open === m.label ? null : m.label)}
              >
                {open === m.label ? 'Hide evidence' : 'How is this counted?'}
              </button>
            </div>
          ))}
        </dl>
        {open && (
          <div className="mt-2 rounded-xl border border-amber-400/20 bg-amber-500/5 p-3" role="region" aria-label={`${open} evidence`}>
            {(() => {
              const m = report.metrics.find((x) => x.label === open)!;
              return (
                <>
                  <p className="text-xs text-amber-100">{m.formula}</p>
                  {m.evidence.length ? (
                    <ul className="mt-2 space-y-0.5">
                      {m.evidence.map((e) => (
                        <li key={e} className="text-xs text-slate-300">· {e}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-xs text-slate-400">No records in this week.</p>
                  )}
                </>
              );
            })()}
          </div>
        )}
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section aria-labelledby="jx-goals-week" className={jx.card}>
          <h3 id="jx-goals-week" className={jx.h2}>Goal progress</h3>
          {report.goals.length ? (
            <ul className="mt-3 space-y-3">
              {report.goals.map((g) => (
                <li key={g.title}>
                  <div className="flex justify-between gap-2 text-sm text-slate-200">
                    <span className="truncate">{g.title}</span>
                    <span className="tabular-nums text-slate-400 text-xs shrink-0">
                      week {g.doneThisWeek}/{g.plannedThisWeek} · overall {g.overallPct}%
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-white/10 overflow-hidden" role="progressbar" aria-label={`${g.title} overall milestones`} aria-valuenow={g.overallPct} aria-valuemin={0} aria-valuemax={100}>
                    <div className="h-full bg-amber-400" style={{ width: `${g.overallPct}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className={`${jx.muted} mt-2`}>No active goals. Set one on Goals &amp; Habits.</p>
          )}
        </section>

        <section aria-labelledby="jx-missed" className={jx.card}>
          <h3 id="jx-missed" className={jx.h2}>Missed commitments</h3>
          {report.missed.length ? (
            <ul className="mt-2 space-y-1">
              {report.missed.map((m) => (
                <li key={m} className="text-sm text-slate-200">· {m}</li>
              ))}
            </ul>
          ) : (
            <p className={`${jx.muted} mt-2`}>None — every task due this week (so far) is done.</p>
          )}
          <h3 className={`${jx.h2} mt-4`}>Repeated bottlenecks</h3>
          {report.bottlenecks.length ? (
            <ul className="mt-2 space-y-1">
              {report.bottlenecks.map((b) => (
                <li key={b.taskId} className="flex items-start gap-2 text-sm text-amber-100">
                  <AlertTriangle className="h-3.5 w-3.5 mt-0.5 text-amber-400 shrink-0" />
                  “{b.text}” pushed back {b.times}× (first due {b.firstDue})
                </li>
              ))}
            </ul>
          ) : (
            <p className={`${jx.muted} mt-2`}>No task has been pushed back twice or more.</p>
          )}
        </section>

        <section aria-labelledby="jx-learning" className={jx.card}>
          <h3 id="jx-learning" className={jx.h2}>Decisions &amp; lessons logged</h3>
          {report.decisions.length + report.lessons.length ? (
            <ul className="mt-2 space-y-1">
              {report.decisions.map((d) => (
                <li key={`d-${d}`} className="text-sm text-slate-200">⚖ {d}</li>
              ))}
              {report.lessons.map((l) => (
                <li key={`l-${l}`} className="text-sm text-slate-200">✎ {l}</li>
              ))}
            </ul>
          ) : (
            <p className={`${jx.muted} mt-2`}>Nothing logged in the Memory Vault journal this week.</p>
          )}
          {report.focusByArea.length > 0 && (
            <>
              <h3 className={`${jx.h2} mt-4`}>Measured time (focus sessions)</h3>
              <ul className="mt-2 space-y-1">
                {report.focusByArea.map((f) => (
                  <li key={f.area} className="text-sm text-slate-200">
                    {f.area}: <span className="tabular-nums">{f.minutes} min</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section aria-labelledby="jx-next" className={jx.card}>
          <h3 id="jx-next" className={jx.h2}>Three priorities for next week</h3>
          {report.nextWeekPriorities.length ? (
            <ol className="mt-2 space-y-1 list-decimal list-inside">
              {report.nextWeekPriorities.map((p) => (
                <li key={p.text} className="text-sm text-slate-200">
                  {p.text} <span className="text-xs text-slate-500">— {p.reason}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className={`${jx.muted} mt-2`}>Plan next week&apos;s milestones on Goals &amp; Habits to see them here.</p>
          )}
          {load.overcommitted && (
            <p className="mt-3 text-sm text-amber-100 flex items-start gap-2">
              <AlertTriangle className="h-3.5 w-3.5 mt-0.5 text-amber-400 shrink-0" />
              Possible overcommitment: {load.reasons.join('; ')}.
            </p>
          )}
          {neglected.length > 0 && (
            <p className="mt-2 text-sm text-slate-300">
              Quiet projects (14+ days): {neglected.map((n) => `${n.title}${n.daysSince !== null ? ` (${n.daysSince}d)` : ''}`).join(', ')}
            </p>
          )}
          <button type="button" className={`${jx.btnPrimary} mt-4`} onClick={() => onAskJarvis('review', `Review my week ${report.weekStart} to ${report.weekEnd} with me.`)}>
            <ArrowRightCircle className="h-3.5 w-3.5" /> Discuss this week with JARVIS
          </button>
        </section>
      </div>

      <p className="text-[11px] text-slate-500">
        Not measured: {report.notMeasured.join(' · ')}. No productivity score is shown because none is defined from your data.
      </p>
    </div>
  );
};
