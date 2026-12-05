import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Brain, Check, Pencil, Trash2, EyeOff, Eye, Clock, Download, Plus, X, Sparkles } from 'lucide-react';
import { db } from '../../db';
import type { CompanionMemoryCategory, CompanionMemoryRecord } from '../../types';
import {
  JARVIS_MEMORY_GROUPS,
  memoryEvidenceClass,
  needsReverification,
  type MemoryEvidenceClass,
} from '../../lib/jarvis/memoryPolicy';
import { CompanionService } from '../../services/companion/companionService';
import { jx } from './jarvisUi';

const CLASS_BADGE: Record<MemoryEvidenceClass, { label: string; cls: string }> = {
  verified: { label: 'Confirmed by you', cls: 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200' },
  observed: { label: 'Observed in app data', cls: 'border-sky-400/30 bg-sky-500/10 text-sky-200' },
  suggestion: { label: 'AI suggestion — unconfirmed', cls: 'border-amber-400/40 bg-amber-500/10 text-amber-200' },
  outdated: { label: 'Outdated', cls: 'border-white/10 bg-white/5 text-slate-400' },
  superseded: { label: 'Superseded', cls: 'border-white/10 bg-white/5 text-slate-400' },
  archived: { label: 'Archived', cls: 'border-white/10 bg-white/5 text-slate-400' },
};

const ALL_CATEGORIES = [...new Set(JARVIS_MEMORY_GROUPS.flatMap((g) => g.categories))];
const fmtDate = (iso?: string) => (iso ? iso.slice(0, 10) : '—');

/** Inspect, confirm, correct, hide and delete everything JARVIS remembers. */
export const MemoryView: React.FC = () => {
  const memories = useLiveQuery(() => db.companion_memories.toArray(), []);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState({ title: '', content: '', category: 'project' as CompanionMemoryCategory, project: '' });
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [status, setStatus] = useState('');

  const groups = useMemo(() => {
    const list = memories ?? [];
    const suggestions = list.filter((m) => memoryEvidenceClass(m) === 'suggestion');
    const facts = list.filter((m) => ['verified', 'observed'].includes(memoryEvidenceClass(m)));
    const history = list.filter((m) => ['outdated', 'superseded', 'archived'].includes(memoryEvidenceClass(m)));
    const stale = facts.filter((m) => needsReverification(m));
    return { suggestions, facts, history, stale };
  }, [memories]);

  const startEdit = (m: CompanionMemoryRecord) => {
    setAdding(false);
    setEditing(m.id);
    setDraft({ title: m.title, content: m.content, category: m.category, project: m.project || '' });
  };

  const say = (msg: string) => {
    setStatus(msg);
    window.setTimeout(() => setStatus(''), 3000);
  };

  const saveEdit = async (id: string) => {
    const res = await CompanionService.correctMemory(id, draft);
    say(res ? 'Saved and marked as confirmed.' : 'Not saved: memories cannot contain passwords, keys or tokens.');
    if (res) setEditing(null);
  };

  const addNew = async () => {
    if (!draft.title.trim() || !draft.content.trim()) return;
    const res = await CompanionService.saveMemory({
      category: draft.category,
      title: draft.title,
      content: draft.content,
      project: draft.project || undefined,
      source: 'manual',
      origin: 'user_confirmed',
    });
    say(res.saved ? 'Memory added.' : res.error || 'Could not save.');
    if (res.saved) {
      setAdding(false);
      setDraft({ title: '', content: '', category: 'project', project: '' });
    }
  };

  const exportJson = async () => {
    const json = await CompanionService.exportMemoriesJson();
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `jarvis-memory-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const editor = (onSave: () => void, onCancel: () => void, saveLabel: string) => (
    <div className="mt-2 space-y-2">
      <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
        <div>
          <label htmlFor="mem-title" className="sr-only">Title</label>
          <input id="mem-title" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="Short title" className={jx.input} />
        </div>
        <div>
          <label htmlFor="mem-cat" className="sr-only">Category</label>
          <select id="mem-cat" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value as CompanionMemoryCategory })} className={`${jx.input} sm:w-48`}>
            {JARVIS_MEMORY_GROUPS.map((g) => (
              <optgroup key={g.id} label={g.label}>
                {g.categories.map((c) => (
                  <option key={c} value={c}>{c.replace('_', ' ')}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
      </div>
      <label htmlFor="mem-content" className="sr-only">What JARVIS should remember</label>
      <textarea id="mem-content" rows={3} value={draft.content} onChange={(e) => setDraft({ ...draft, content: e.target.value })} placeholder="What should JARVIS remember?" className={jx.input} />
      <label htmlFor="mem-project" className="sr-only">Project (optional)</label>
      <input id="mem-project" value={draft.project} onChange={(e) => setDraft({ ...draft, project: e.target.value })} placeholder="Project (optional), e.g. PAWAN SHAKTI" className={jx.input} />
      <div className="flex gap-2">
        <button type="button" className={jx.btnPrimary} onClick={onSave} disabled={!draft.title.trim() || !draft.content.trim()}>{saveLabel}</button>
        <button type="button" className={jx.btn} onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );

  const row = (m: CompanionMemoryRecord, actions: 'suggestion' | 'fact' | 'history') => {
    const cls = memoryEvidenceClass(m);
    const badge = CLASS_BADGE[cls];
    const stale = needsReverification(m);
    return (
      <li key={m.id} className={`${jx.cardTight} ${stale ? 'border-amber-400/25' : ''}`}>
        {editing === m.id ? (
          editor(() => saveEdit(m.id), () => setEditing(null), 'Save as confirmed')
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
              <span className={`rounded-full border px-2 py-0.5 ${badge.cls}`}>{badge.label}</span>
              <span className="text-slate-500">{m.category.replace('_', ' ')}</span>
              {m.project && <span className="text-slate-500">· {m.project}</span>}
              {m.visibility === 'private' && <span className="text-slate-400">· private</span>}
              {stale && <span className="text-amber-300 flex items-center gap-0.5"><Clock className="h-3 w-3" /> not re-checked in 90+ days</span>}
            </div>
            <div className="mt-1 text-sm font-medium text-slate-100 break-words">{m.title}</div>
            <p className="text-sm text-slate-300 break-words">{m.content}</p>
            <div className="mt-1 text-[10px] text-slate-500">
              Source: {m.source} · added {fmtDate(m.created_at)} · last verified {fmtDate(m.last_verified_at)} · confidence {Math.round((m.confidence ?? 0) * 100)}%
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(actions === 'suggestion' || stale) && (
                <button type="button" className={jx.btnPrimary} onClick={async () => { await CompanionService.confirmMemory(m.id); say('Confirmed — JARVIS may now rely on it.'); }}>
                  <Check className="h-3.5 w-3.5" /> {actions === 'suggestion' ? "It's true" : 'Still true'}
                </button>
              )}
              {actions !== 'history' && (
                <button type="button" className={jx.btn} onClick={() => startEdit(m)} aria-label={`Edit memory: ${m.title}`}>
                  <Pencil className="h-3.5 w-3.5" /> {actions === 'suggestion' ? 'Fix & confirm' : 'Edit'}
                </button>
              )}
              {actions === 'fact' && (
                <>
                  <button type="button" className={jx.btn} onClick={async () => { await CompanionService.markMemoryOutdated(m.id); say('Marked outdated.'); }}>
                    No longer true
                  </button>
                  <button
                    type="button"
                    className={jx.btn}
                    aria-pressed={m.visibility === 'private'}
                    onClick={() => CompanionService.setMemoryVisibility(m.id, m.visibility === 'private' ? 'agents' : 'private')}
                    title={m.visibility === 'private' ? 'Let JARVIS use this in conversations' : 'Keep this out of conversations'}
                  >
                    {m.visibility === 'private' ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                    {m.visibility === 'private' ? 'Use in chats' : 'Make private'}
                  </button>
                </>
              )}
              {confirmDelete === m.id ? (
                <>
                  <button type="button" className={jx.btnDanger} onClick={async () => { await CompanionService.deleteMemory(m.id); setConfirmDelete(null); say('Deleted permanently.'); }}>
                    Delete permanently
                  </button>
                  <button type="button" className={jx.btn} onClick={() => setConfirmDelete(null)}>Keep</button>
                </>
              ) : (
                <button type="button" className={jx.btn} onClick={() => setConfirmDelete(m.id)} aria-label={`Delete memory: ${m.title}`}>
                  <Trash2 className="h-3.5 w-3.5" /> {actions === 'suggestion' ? 'Dismiss' : 'Delete'}
                </button>
              )}
            </div>
          </>
        )}
      </li>
    );
  };

  if (!memories) return <div className="hub-skeleton h-64 rounded-2xl" aria-busy="true" />;

  return (
    <div className="space-y-4">
      <section className={jx.card} aria-labelledby="jx-mem">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="jx-mem" className={`${jx.h2} flex items-center gap-2`}>
            <Brain className="h-4 w-4 text-cyan-300" /> Personal memory
          </h2>
          <div className="flex gap-2">
            <button type="button" className={jx.btn} onClick={exportJson}><Download className="h-3.5 w-3.5" /> Export</button>
            <button type="button" className={jx.btnPrimary} onClick={() => { setAdding(true); setEditing(null); setDraft({ title: '', content: '', category: 'project', project: '' }); }}>
              <Plus className="h-3.5 w-3.5" /> Add memory
            </button>
          </div>
        </div>
        <p className={`${jx.muted} mt-1`}>
          JARVIS only treats memories you confirmed (or records from your app data) as facts. Anything it picked up from conversation waits here
          as a suggestion until you confirm, fix or dismiss it.
        </p>
        <p role="status" aria-live="polite" className="mt-1 text-xs text-emerald-300">{status}</p>
        {adding && editor(addNew, () => setAdding(false), 'Save memory')}
      </section>

      {groups.suggestions.length > 0 && (
        <section className={jx.card} aria-labelledby="jx-mem-sugg">
          <h3 id="jx-mem-sugg" className={`${jx.h2} flex items-center gap-2`}>
            <Sparkles className="h-4 w-4 text-amber-300" /> Waiting for your review ({groups.suggestions.length})
          </h3>
          <ul className="mt-3 space-y-2">{groups.suggestions.map((m) => row(m, 'suggestion'))}</ul>
        </section>
      )}

      {groups.facts.length === 0 && groups.suggestions.length === 0 ? (
        <section className={jx.card}>
          <p className={jx.body}>JARVIS doesn&apos;t remember anything about you yet. Add a goal, a preference or how you like to work.</p>
        </section>
      ) : (
        JARVIS_MEMORY_GROUPS.map((g) => {
          const items = groups.facts.filter((m) => g.categories.includes(m.category));
          if (items.length === 0) return null;
          return (
            <section key={g.id} className={jx.card} aria-labelledby={`jx-mem-${g.id}`}>
              <h3 id={`jx-mem-${g.id}`} className={jx.h2}>{g.label} <span className="text-slate-500 font-normal">({items.length})</span></h3>
              <ul className="mt-3 space-y-2">{items.map((m) => row(m, 'fact'))}</ul>
            </section>
          );
        })
      )}

      {groups.facts.some((m) => !ALL_CATEGORIES.includes(m.category)) && (
        <section className={jx.card}>
          <h3 className={jx.h2}>Other</h3>
          <ul className="mt-3 space-y-2">{groups.facts.filter((m) => !ALL_CATEGORIES.includes(m.category)).map((m) => row(m, 'fact'))}</ul>
        </section>
      )}

      {groups.history.length > 0 && (
        <section className={jx.card}>
          <button type="button" className="flex w-full items-center justify-between text-left cursor-pointer" aria-expanded={showHistory} onClick={() => setShowHistory((v) => !v)}>
            <span className={jx.h2}>History — outdated &amp; superseded ({groups.history.length})</span>
            {showHistory ? <X className="h-4 w-4 text-slate-400" /> : <Plus className="h-4 w-4 text-slate-400" />}
          </button>
          {showHistory && <ul className="mt-3 space-y-2">{groups.history.map((m) => row(m, 'history'))}</ul>}
        </section>
      )}
    </div>
  );
};
