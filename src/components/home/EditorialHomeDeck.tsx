import React, { useState } from 'react';
import { Check, Crosshair, Plus, ArrowRight, Calendar, AlertCircle, Moon, Terminal } from 'lucide-react';
import type { Area, EventItem, Habit, HabitLog, Meeting, Task } from '../../types';
import { getGreeting, formatShortDate } from '../../lib/utils';
import { Button, Panel, Badge } from '../ui/primitives';

interface EditorialHomeDeckProps {
  today: string;
  areas: Area[];
  currentArea: string;
  focusTask: Task | null;
  overdueTasks: Task[];
  todayTasksDone: number;
  todayTasksTotal: number;
  habits: Habit[];
  habitLogs: HabitLog[];
  focusMinutesToday?: number;
  upcomingItems: Array<{ id: string; title: string; date: string; time?: string }>;
  onCompleteTask: (task: Task) => void;
  onStartFocus: (task: Task) => void;
  onQuickAdd: (text: string, area: string) => Promise<void> | void;
  onOpenShutdown: () => void;
  onNavigate: (tab: string) => void;
  showExtendedStage: boolean;
  onToggleExtendedStage: () => void;
}

export const EditorialHomeDeck: React.FC<EditorialHomeDeckProps> = ({
  today,
  areas,
  currentArea,
  focusTask,
  overdueTasks,
  todayTasksDone,
  todayTasksTotal,
  habits,
  habitLogs,
  focusMinutesToday = 0,
  upcomingItems,
  onCompleteTask,
  onStartFocus,
  onQuickAdd,
  onOpenShutdown,
  onNavigate,
  showExtendedStage,
  onToggleExtendedStage,
}) => {
  const [quickInput, setQuickInput] = useState('');
  const [adding, setAdding] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const saveData =
    typeof navigator !== 'undefined' &&
    Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
  const showHeroVideo = !prefersReducedMotion && !saveData && !videoFailed;

  const activeHabits = habits.filter((h) => !h.archived);
  const habitsDoneToday = activeHabits.filter((h) =>
    habitLogs.some((l) => l.habit_id === h.id && l.date === today)
  ).length;

  const totalUnits = todayTasksTotal + activeHabits.length;
  const doneUnits = todayTasksDone + habitsDoneToday;
  const progressPct = totalUnits > 0 ? Math.round((doneUnits / totalUnits) * 100) : 100;
  const ringR = 26;
  const ringC = 2 * Math.PI * ringR;
  const ringOffset = ringC * (1 - progressPct / 100);

  const nextTwo = upcomingItems.slice(0, 2);
  const shownOverdue = overdueTasks.slice(0, 3);

  const handleQuickSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickInput.trim();
    if (!trimmed) return;
    setAdding(true);
    try {
      const fallbackArea = currentArea !== 'All' ? currentArea : areas[0]?.name || 'PAWAN SHAKTI';
      await onQuickAdd(trimmed, fallbackArea);
      setQuickInput('');
    } finally {
      setAdding(false);
    }
  };

  return (
    <section aria-label="Daily Editorial Overview" className="space-y-6">
      {/* Masthead */}
      <header className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[var(--hub-line)]">
        <div className="space-y-1 max-w-[65ch]">
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.12em] text-[var(--hub-muted)]">
            <span className="text-[var(--hub-accent)] font-semibold">01</span>
            <span aria-hidden="true">/</span>
            <span>Field Notebook · {today}</span>
          </div>
          <h1 className="font-display text-3xl sm:text-[40px] font-bold text-[var(--hub-ink)] tracking-tight leading-[1.12]">
            {getGreeting('Yaswanth')}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" size="sm" onClick={() => onNavigate('buddy')}>
            <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Open JARVIS</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={onOpenShutdown}>
            <Moon className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Daily Shutdown</span>
          </Button>
          <Button variant="ghost" size="sm" onClick={onToggleExtendedStage} aria-expanded={showExtendedStage}>
            <span>{showExtendedStage ? 'Hide 3D & Dock' : 'See more'}</span>
          </Button>
        </div>
      </header>

      {/* Atmospheric Editorial Hero Strip (Poster-first; silent loop when video files are present) */}
      <figure className="relative w-full overflow-hidden rounded-[var(--hub-radius)] border border-[var(--hub-line)] bg-[var(--hub-surface)] aspect-[21/7] min-h-[140px] max-h-[240px]">
        {showHeroVideo ? (
          <video
            className="w-full h-full object-cover"
            poster="/media/hero-poster-1376.webp"
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            aria-label="Small wind turbine on a grassy ridge at dawn"
            onError={() => setVideoFailed(true)}
          >
            <source src="/media/hero.webm" type="video/webm" />
            <source src="/media/hero.mp4" type="video/mp4" />
          </video>
        ) : (
          <img
            src="/media/hero-poster-1376.webp"
            srcSet="/media/hero-poster-800.webp 800w, /media/hero-poster-1376.webp 1376w"
            sizes="(min-width: 1280px) 1100px, 100vw"
            width={1376}
            height={768}
            fetchPriority="high"
            alt="Small wind turbine on a grassy ridge at dawn overlooking golden mist"
            className="w-full h-full object-cover"
            decoding="async"
          />
        )}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/75 via-black/35 to-transparent"
          aria-hidden="true"
        />
        <figcaption className="absolute bottom-2.5 left-3.5 right-3.5 flex items-center justify-between gap-2 text-[11px] font-mono text-[#f5f2eb] tracking-wide">
          <span>FIELD ATMOSPHERE · DAWN RIDGE</span>
          <span className="hidden sm:inline opacity-80">PAWAN SHAKTI · TRL 4 WORKBENCH</span>
        </figcaption>
      </figure>

      {/* Asymmetric 12-Column Grid: 7-col Primary + 5-col Margin */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 Columns: Today's Focus + Always-Visible Quick Add + Overdue */}
        <div className="lg:col-span-7 space-y-5">
          {/* ONE "Today's Focus" Item */}
          <Panel className="border-l-4 border-l-[var(--hub-accent)] space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--hub-accent)] font-semibold">
                Today’s Single Focus
              </span>
              {focusTask?.area && <Badge tone="neutral">{focusTask.area}</Badge>}
            </div>

            {focusTask ? (
              <div className="space-y-4">
                <p className="font-display text-xl sm:text-2xl font-semibold text-[var(--hub-ink)] leading-snug max-w-[65ch]">
                  {focusTask.text}
                </p>
                <div className="flex flex-wrap items-center gap-2.5">
                  <Button variant="primary" size="sm" onClick={() => onStartFocus(focusTask)}>
                    <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Start Focus</span>
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => onCompleteTask(focusTask)}>
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Mark Done</span>
                  </Button>
                  {focusTask.due_date && (
                    <span className="font-mono text-xs text-[var(--hub-muted)] ml-auto">
                      Due {formatShortDate(focusTask.due_date)}
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-base text-[var(--hub-muted)]">
                  No urgent focus item queued. Add one below or pick from Tasks.
                </p>
                <Button variant="secondary" size="sm" onClick={() => onNavigate('tasks')}>
                  <span>Open Tasks</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Button>
              </div>
            )}
          </Panel>

          {/* Always-Visible Quick Add */}
          <form onSubmit={handleQuickSubmit} className="flex items-center gap-2">
            <label htmlFor="home-quick-add" className="sr-only">
              Quick add a task
            </label>
            <input
              id="home-quick-add"
              type="text"
              value={quickInput}
              onChange={(e) => setQuickInput(e.target.value)}
              placeholder="Quick add a task or next action…"
              className="flex-1 h-10 px-3.5 rounded-[var(--hub-radius-sm)] border border-[var(--hub-line)] bg-[var(--hub-surface)] text-sm text-[var(--hub-ink)] placeholder:text-[var(--hub-muted)] focus:outline-none focus:border-[var(--hub-accent)] focus:ring-2 focus:ring-[var(--hub-accent)]/20"
            />
            <Button type="submit" variant="primary" size="md" loading={adding}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add</span>
            </Button>
          </form>

          {/* Overdue Items in Amber */}
          {overdueTasks.length > 0 && (
            <Panel className="border-[var(--hub-amber)]/50 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[var(--hub-amber)] font-mono text-xs font-semibold uppercase tracking-[0.1em]">
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{overdueTasks.length} Overdue</span>
                </div>
                {overdueTasks.length > 3 && (
                  <button
                    type="button"
                    onClick={() => onNavigate('tasks')}
                    className="font-mono text-xs text-[var(--hub-amber)] hover:underline cursor-pointer"
                  >
                    See all →
                  </button>
                )}
              </div>
              <ul className="divide-y divide-[var(--hub-line)]">
                {shownOverdue.map((t) => (
                  <li key={t.id} className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onCompleteTask(t)}
                      className="text-left text-sm text-[var(--hub-ink)] hover:text-[var(--hub-accent)] transition-colors cursor-pointer truncate"
                    >
                      {t.text}
                    </button>
                    {t.due_date && (
                      <span className="font-mono text-xs text-[var(--hub-amber)] shrink-0">
                        {formatShortDate(t.due_date)}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>

        {/* Right 5 Columns: Today's Progress + Next Two Events */}
        <div className="lg:col-span-5 space-y-5">
          {/* Today's Progress (Tasks + Habits + Focus Check-In) */}
          <Panel className="space-y-3">
            <div className="flex items-center justify-between gap-5">
              <div className="space-y-1.5 min-w-0">
                <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--hub-muted)]">
                  Today’s Progress
                </p>
                <p className="font-display text-2xl font-bold text-[var(--hub-ink)] tabular-nums">
                  {doneUnits} / {totalUnits}
                </p>
                <p className="text-xs text-[var(--hub-muted)]">
                  {todayTasksDone}/{todayTasksTotal} tasks · {habitsDoneToday}/{activeHabits.length} habits · {focusMinutesToday}m focus
                </p>
              </div>

              {/* One meaningful motion: progress ring */}
              <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
                <svg viewBox="0 0 64 64" className="w-16 h-16 -rotate-90" aria-hidden="true">
                  <circle
                    cx="32"
                    cy="32"
                    r={ringR}
                    fill="none"
                    stroke="var(--hub-line)"
                    strokeWidth="5"
                  />
                  <circle
                    cx="32"
                    cy="32"
                    r={ringR}
                    fill="none"
                    stroke="var(--hub-accent)"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray={ringC}
                    strokeDashoffset={ringOffset}
                    className="transition-[stroke-dashoffset] duration-300 ease-out"
                  />
                </svg>
                <span className="absolute font-mono text-xs font-semibold text-[var(--hub-ink)] tabular-nums">
                  {progressPct}%
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--hub-line)] flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] text-[var(--hub-muted)]">
                Discipline check-in
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => (focusTask ? onStartFocus(focusTask) : onNavigate('focus'))}
                  className="px-2.5 py-1 rounded-[7px] border border-[var(--hub-line)] bg-[var(--hub-surface-2)] text-xs font-medium text-[var(--hub-ink)] hover:border-[var(--hub-accent)] hover:text-[var(--hub-accent)] transition-colors cursor-pointer"
                >
                  Focus 25m
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('goals')}
                  className="px-2.5 py-1 rounded-[7px] border border-[var(--hub-line)] bg-[var(--hub-surface-2)] text-xs font-medium text-[var(--hub-ink)] hover:border-[var(--hub-accent)] hover:text-[var(--hub-accent)] transition-colors cursor-pointer"
                >
                  Habits
                </button>
              </div>
            </div>
          </Panel>

          {/* Next Two Events */}
          <Panel className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--hub-muted)] flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Next Two Events</span>
              </span>
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="font-mono text-xs text-[var(--hub-accent)] hover:underline cursor-pointer"
              >
                Calendar →
              </button>
            </div>

            {nextTwo.length > 0 ? (
              <ul className="divide-y divide-[var(--hub-line)]">
                {nextTwo.map((ev) => (
                  <li key={ev.id} className="py-2.5 first:pt-0 last:pb-0 flex items-baseline justify-between gap-3">
                    <span className="text-sm font-medium text-[var(--hub-ink)] truncate">
                      {ev.title}
                    </span>
                    <span className="font-mono text-xs text-[var(--hub-muted)] shrink-0">
                      {ev.time || formatShortDate(ev.date)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-[var(--hub-muted)]">
                Clear schedule ahead.
              </p>
            )}
          </Panel>

          {/* Direct AI Agent Link */}
          <Panel className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--hub-accent)] flex items-center gap-1.5">
                <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
                <span>JARVIS · Personal Agent</span>
              </span>
              <button
                type="button"
                onClick={() => onNavigate('buddy')}
                className="font-mono text-xs text-[var(--hub-accent)] hover:underline cursor-pointer"
              >
                Open →
              </button>
            </div>
            <p className="text-xs text-[var(--hub-muted)] leading-relaxed">
              Daily briefing, 8 reasoning modes, Thinking Gym, and verified personal memory.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => onNavigate('buddy')}>
                <span>Ask JARVIS</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Button>
              <Button variant="ghost" size="sm" onClick={() => onNavigate('ai-copilot')}>
                <span>AI Copilot</span>
              </Button>
            </div>
          </Panel>
        </div>
      </div>
    </section>
  );
};
