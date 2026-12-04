import React, { useState } from 'react';
import { X, Check } from 'lucide-react';
import { db } from '../../db';
import { generateId, getTodayISO } from '../../lib/utils';
import { TaskService } from '../../services/sync/taskService';
import { toast } from '../../lib/toast';
import { Button, Field } from '../ui/primitives';
import { inputClasses } from '../ui/uiClasses';

interface DailyShutdownModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultArea?: string;
}

/**
 * End-of-day 3-question reflection that persists to the Memory Vault (db.notes)
 * and optionally creates tomorrow's #1 focus task.
 */
export const DailyShutdownModal: React.FC<DailyShutdownModalProps> = ({
  isOpen,
  onClose,
  defaultArea = 'PAWAN SHAKTI',
}) => {
  const [wentWell, setWentWell] = useState('');
  const [unfinished, setUnfinished] = useState('');
  const [tomorrowFocus, setTomorrowFocus] = useState('');
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wentWell.trim() && !unfinished.trim() && !tomorrowFocus.trim()) {
      onClose();
      return;
    }
    setSaving(true);
    try {
      const today = getTodayISO();
      const now = new Date().toISOString();
      const body = [
        `## Daily Shutdown — ${today}`,
        wentWell.trim() ? `**1. What moved forward today?**\n${wentWell.trim()}` : '',
        unfinished.trim() ? `**2. What is still open or learned?**\n${unfinished.trim()}` : '',
        tomorrowFocus.trim() ? `**3. Tomorrow's #1 focus:**\n${tomorrowFocus.trim()}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      await db.notes.add({
        id: generateId(),
        title: `Shutdown Reflection — ${today}`,
        body,
        area: defaultArea !== 'All' ? defaultArea : 'PAWAN SHAKTI',
        pinned: false,
        tags: ['shutdown', 'reflection'],
        created_at: now,
        updated_at: now,
      });

      if (tomorrowFocus.trim()) {
        const d = new Date();
        d.setDate(d.getDate() + 1);
        const tomorrowIso = d.toISOString().slice(0, 10);
        await TaskService.create({
          text: tomorrowFocus.trim(),
          done: false,
          area: defaultArea !== 'All' ? defaultArea : 'PAWAN SHAKTI',
          priority: 'high',
          due_date: tomorrowIso,
          starred: true,
        });
      }

      toast('Shutdown saved to Memory Vault and tomorrow’s focus set.', 'success');
      setWentWell('');
      setUnfinished('');
      setTomorrowFocus('');
      onClose();
    } catch {
      toast('Could not save shutdown reflection.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSave}
        role="dialog"
        aria-modal="true"
        aria-label="Daily Shutdown Ritual"
        className="w-full max-w-lg rounded-[var(--hub-radius)] border border-[var(--hub-line)] bg-[var(--hub-surface)] p-6 space-y-5"
      >
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-[var(--hub-line)]">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--hub-muted)]">
              End-of-Day Ritual
            </p>
            <h3 className="font-display text-xl font-bold text-[var(--hub-ink)] mt-0.5">
              Daily Shutdown
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Daily Shutdown"
            className="p-1.5 rounded-[var(--hub-radius-sm)] text-[var(--hub-muted)] hover:text-[var(--hub-ink)] hover:bg-[var(--hub-surface-hover)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4">
          <Field label="1. What moved forward today?">
            {(props) => (
              <textarea
                {...props}
                rows={2}
                value={wentWell}
                onChange={(e) => setWentWell(e.target.value)}
                placeholder="Completed test rig wiring, reviewed V3F gaps..."
                className={`${inputClasses()} h-auto py-2`}
              />
            )}
          </Field>

          <Field label="2. What is unfinished or needs attention?" optional>
            {(props) => (
              <textarea
                {...props}
                rows={2}
                value={unfinished}
                onChange={(e) => setUnfinished(e.target.value)}
                placeholder="Follow up on supplier quote..."
                className={`${inputClasses()} h-auto py-2`}
              />
            )}
          </Field>

          <Field label="3. Tomorrow’s single #1 focus" hint="Creates a starred high-priority task for tomorrow.">
            {(props) => (
              <input
                {...props}
                type="text"
                value={tomorrowFocus}
                onChange={(e) => setTomorrowFocus(e.target.value)}
                placeholder="e.g. Run 1 Hz closed-loop P-v bench capture"
                className={inputClasses()}
              />
            )}
          </Field>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--hub-line)]">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={saving}>
            <Check className="w-4 h-4" aria-hidden="true" />
            <span>Save &amp; Close Day</span>
          </Button>
        </div>
      </form>
    </div>
  );
};
