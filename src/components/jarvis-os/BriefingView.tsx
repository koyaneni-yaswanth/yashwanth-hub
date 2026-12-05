import React, { useEffect, useState } from 'react';
import { Sun, Moon, Target, AlertTriangle, CalendarClock, Timer, CheckCircle2, ArrowRightCircle, RefreshCw } from 'lucide-react';
import { buildEveningReview, buildMorningBriefing, type EveningReview, type MorningBriefing } from '../../lib/jarvis/evidence';
import { loadEvidenceInput } from '../../services/jarvis/jarvisService';
import { DailyShutdownModal } from '../home/DailyShutdownModal';
import { jx } from './jarvisUi';

interface BriefingViewProps {
  /** Opens Talk in a given mode with an optional starter message. */
  onAskJarvis: (modeId: 'plan_day' | 'review', prompt?: string) => void;
}

/** Morning briefing + evening review, computed only from records in this hub. */
export const BriefingView: React.FC<BriefingViewProps> = ({ onAskJarvis }) => {
  const [morning, setMorning] = useState<MorningBriefing | null>(null);
  const [evening, setEvening] = useState<EveningReview | null>(null);
  const [loading, setLoading] = useState(true);
  const [showShutdown, setShowShutdown] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [hour] = useState(() => new Date().getHours());

  useEffect(() => {
    let alive = true;
    loadEvidenceInput()
      .then((input) => {
        if (!alive) return;
        setMorning(buildMorningBriefing(input));
        setEvening(buildEveningReview(input));
      })
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [refreshKey]);

  if (loading || !morning || !evening) {
    return (
      <div className="space-y-3" aria-busy="true">
        <div className="hub-skeleton h-40 rounded-2xl" />
        <div className="hub-skeleton h-32 rounded-2xl" />
      </div>
    );
  }

  const morningCard = (
    <section aria-labelledby="jx-morning" className={jx.card}>
      <div className="flex items-center justify-between gap-2">
        <h2 id="jx-morning" className={`${jx.h2} flex items-center gap-2`}>
          <Sun className="h-4 w-4 text-amber-300" /> Morning briefing · {morning.date}
        </h2>
        <button type="button" className={jx.btn} onClick={() => setRefreshKey((k) => k + 1)} aria-label="Refresh briefing">
          <RefreshCw className="h-3.5 w-3.5" />
        </button>
      </div>

      {morning.isEmpty ? (
        <p className={`${jx.body} mt-3`}>
          There are no tasks, goals or events in your hub yet, so there is nothing to brief on. Add a task or goal and the briefing fills in from it.
        </p>
      ) : (
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          <div className="space-y-4">
            <div>
              <div className={jx.label}>Most important objective</div>
              {morning.objective ? (
                <p className="mt-1 text-base font-semibold text-slate-100 flex items-start gap-2">
                  <Target className="h-4 w-4 mt-1 text-amber-300 shrink-0" />
                  <span>
                    {morning.objective.text}
                    <span className="block text-xs font-normal text-slate-400 mt-0.5">Why: {morning.objective.reason}</span>
                  </span>
                </p>
              ) : (
                <p className={jx.muted}>No open tasks or milestones.</p>
              )}
            </div>
            <div>
              <div className={jx.label}>Three priority actions</div>
              {morning.priorities.length ? (
                <ol className="mt-1 space-y-1.5 list-decimal list-inside">
                  {morning.priorities.map((p) => (
                    <li key={p.text} className={jx.body}>
                      {p.text} <span className="text-xs text-slate-500">— {p.reason}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className={jx.muted}>Nothing else is open.</p>
              )}
            </div>
            {morning.focusBlock && (
              <div className="flex items-start gap-2">
                <Timer className="h-4 w-4 mt-0.5 text-sky-300 shrink-0" />
                <p className={jx.body}>
                  Recommended focus block: <strong>{morning.focusBlock.start}–{morning.focusBlock.end}</strong>
                  <span className="block text-xs text-slate-500">{morning.focusBlock.basis}</span>
                </p>
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div>
              <div className={jx.label}>Deadlines (next 7 days, goals 14)</div>
              {morning.deadlines.length ? (
                <ul className="mt-1 space-y-1">
                  {morning.deadlines.map((d) => (
                    <li key={`${d.kind}-${d.text}`} className="flex items-center gap-2 text-sm text-slate-200">
                      <CalendarClock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      <span className="font-mono text-xs text-slate-400">{d.date}</span>
                      <span className="truncate">{d.text}</span>
                      {d.kind === 'goal' && <span className="text-[10px] text-amber-300">goal</span>}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={jx.muted}>No deadlines in range.</p>
              )}
            </div>
            <div>
              <div className={jx.label}>Today&apos;s calendar</div>
              {morning.todaysEvents.length ? (
                <ul className="mt-1 space-y-1">
                  {morning.todaysEvents.map((e) => (
                    <li key={`${e.time}-${e.title}`} className="text-sm text-slate-200">
                      <span className="font-mono text-xs text-slate-400 mr-2">{e.time}</span>
                      {e.title}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={jx.muted}>No events today.</p>
              )}
            </div>
            <div>
              <div className={jx.label}>Potential obstacles</div>
              {morning.obstacles.length ? (
                <ul className="mt-1 space-y-1">
                  {morning.obstacles.map((o) => (
                    <li key={o} className="flex items-start gap-2 text-sm text-amber-100">
                      <AlertTriangle className="h-3.5 w-3.5 mt-0.5 text-amber-400 shrink-0" />
                      {o}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={jx.muted}>None found in your records.</p>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className={jx.btnPrimary} onClick={() => onAskJarvis('plan_day')}>
          <ArrowRightCircle className="h-3.5 w-3.5" /> Plan my day with JARVIS
        </button>
      </div>
      <p className="mt-2 text-[11px] text-slate-500">Computed from your tasks, goals, milestones and calendar — nothing is guessed.</p>
    </section>
  );

  const eveningCard = (
    <section aria-labelledby="jx-evening" className={jx.card}>
      <h2 id="jx-evening" className={`${jx.h2} flex items-center gap-2`}>
        <Moon className="h-4 w-4 text-sky-300" /> Evening review · {evening.date}
      </h2>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        <div>
          <div className={jx.label}>Completed today (recorded)</div>
          {evening.completed.length ? (
            <ul className="mt-1 space-y-1">
              {evening.completed.map((t) => (
                <li key={t} className="flex items-start gap-2 text-sm text-slate-200">
                  <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 text-emerald-400 shrink-0" />
                  {t}
                </li>
              ))}
            </ul>
          ) : (
            <p className={jx.muted}>No completions recorded today.</p>
          )}
        </div>
        <div>
          <div className={jx.label}>Postponed today</div>
          {evening.postponed.length ? (
            <ul className="mt-1 space-y-1">
              {evening.postponed.map((p) => (
                <li key={p.text} className="text-sm text-slate-200">
                  {p.text} <span className="text-xs text-slate-500">→ {p.to}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className={jx.muted}>Nothing moved later today.</p>
          )}
        </div>
        <div>
          <div className={jx.label}>Focus</div>
          <p className={jx.body}>
            {evening.focusSessions > 0
              ? `${evening.focusMinutes} min across ${evening.focusSessions} session${evening.focusSessions === 1 ? '' : 's'}`
              : 'No finished focus sessions today.'}
          </p>
          {evening.distractions.length > 0 && <p className={`${jx.muted} mt-1`}>Distractions you noted: {evening.distractions.join(', ')}</p>}
        </div>
        <div>
          <div className={jx.label}>Habits</div>
          <p className={jx.body}>
            {evening.habitsDone.length || evening.habitsOpen.length
              ? `Done: ${evening.habitsDone.join(', ') || 'none'} · Open: ${evening.habitsOpen.join(', ') || 'none'}`
              : 'No habits set.'}
          </p>
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-white/10 bg-[#0d1219] p-3">
        <div className={jx.label}>Only you can answer these</div>
        <ul className="mt-1 space-y-0.5">
          {evening.openQuestions.map((q) => (
            <li key={q} className="text-sm text-slate-300">· {q}</li>
          ))}
        </ul>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={jx.btnPrimary} onClick={() => setShowShutdown(true)}>
            Write tonight&apos;s reflection
          </button>
          <button type="button" className={jx.btn} onClick={() => onAskJarvis('review', 'Review today with me using the evidence.')}>
            Review today with JARVIS
          </button>
        </div>
      </div>
    </section>
  );

  return (
    <div className="space-y-4">
      {hour >= 17 ? eveningCard : morningCard}
      {hour >= 17 ? morningCard : eveningCard}
      <DailyShutdownModal
        isOpen={showShutdown}
        onClose={() => {
          setShowShutdown(false);
          setRefreshKey((k) => k + 1);
        }}
      />
    </div>
  );
};
