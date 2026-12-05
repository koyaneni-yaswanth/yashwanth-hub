/**
 * JARVIS memory policy — the single place that decides what counts as a personal FACT.
 *
 * Evidence classes:
 *  - verified   : the user wrote or confirmed it.
 *  - observed   : recorded from app data or connected integrations.
 *  - suggestion : AI-extracted or AI-proposed; shown for review, NEVER used as fact.
 *  - outdated   : the user marked it no longer true.
 *  - superseded / archived : kept for history only.
 *
 * Pure and dependency-free (type-only imports) so it is unit-tested in Node.
 */
import type {
  CompanionMemoryCategory,
  CompanionMemoryRecord,
} from '../../types';

export type MemoryEvidenceClass = 'verified' | 'observed' | 'suggestion' | 'outdated' | 'superseded' | 'archived';

/** Categories the Supabase check constraint accepts today (see 20261127_jarvis4_companion_os.sql). */
export const LEGACY_CLOUD_CATEGORIES: CompanionMemoryCategory[] = [
  'preference', 'goal', 'project', 'milestone', 'architecture', 'decision', 'unfinished_task', 'learning', 'workflow', 'contact',
];

/** The 12 categories the JARVIS memory view groups by (spec §4), mapped onto stored categories. */
export const JARVIS_MEMORY_GROUPS: { id: string; label: string; categories: CompanionMemoryCategory[] }[] = [
  { id: 'profile', label: 'Personal profile', categories: ['profile', 'contact'] },
  { id: 'goals', label: 'Long-term goals', categories: ['goal', 'milestone'] },
  { id: 'projects', label: 'Active projects', categories: ['project', 'architecture', 'unfinished_task'] },
  { id: 'interests', label: 'Technical interests', categories: ['technical_interest'] },
  { id: 'skills', label: 'Skills & learning', categories: ['skill', 'learning'] },
  { id: 'decisions', label: 'Decisions', categories: ['decision'] },
  { id: 'commitments', label: 'Commitments', categories: ['commitment'] },
  { id: 'habits', label: 'Habits & routines', categories: ['habit', 'workflow'] },
  { id: 'reflections', label: 'Reflections', categories: ['reflection'] },
  { id: 'challenges', label: 'Challenges', categories: ['challenge'] },
  { id: 'lessons', label: 'Lessons learned', categories: ['lesson'] },
  { id: 'preferences', label: 'Preferences', categories: ['preference'] },
];

/** Verified memories older than this are still used, but flagged for a quick re-check. */
export const REVERIFY_AFTER_DAYS = 90;

const DAY_MS = 86_400_000;

export function memoryEvidenceClass(m: CompanionMemoryRecord): MemoryEvidenceClass {
  if (m.status === 'outdated') return 'outdated';
  if (m.status === 'superseded') return 'superseded';
  if (m.status === 'archived') return 'archived';
  if (m.status === 'suggested' || m.origin === 'ai_suggestion') {
    return m.verified_by_user ? 'verified' : 'suggestion';
  }
  if (m.verified_by_user || m.origin === 'user_confirmed') return 'verified';
  if (m.origin === 'observation') return 'observed';
  // Records written before origins existed:
  if (m.source === 'manual') return 'verified'; // the user typed it into the memory studio
  if (m.source === 'awareness' || m.source === 'tool' || m.source === 'briefing') return 'observed';
  return 'suggestion'; // auto-extracted from conversation and never confirmed
}

function isExpired(m: CompanionMemoryRecord, nowMs: number): boolean {
  return Boolean(m.expires_at && Date.parse(m.expires_at) <= nowMs);
}

/** True only for memories JARVIS may state as facts in a conversation. */
export function isUsableAsFact(m: CompanionMemoryRecord, now: Date = new Date()): boolean {
  const cls = memoryEvidenceClass(m);
  return (cls === 'verified' || cls === 'observed') && m.visibility !== 'private' && !isExpired(m, now.getTime());
}

export function needsReverification(m: CompanionMemoryRecord, now: Date = new Date()): boolean {
  if (memoryEvidenceClass(m) !== 'verified') return false;
  const last = Date.parse(m.last_verified_at || m.updated_at || m.created_at);
  return Number.isFinite(last) && now.getTime() - last > REVERIFY_AFTER_DAYS * DAY_MS;
}

/** Patch that turns a memory into a user-confirmed fact. */
export function confirmPatch(nowIso: string): Partial<CompanionMemoryRecord> {
  return {
    status: 'active',
    verified_by_user: true,
    origin: 'user_confirmed',
    confidence: 1,
    durability: 'long_term',
    expires_at: undefined,
    last_verified_at: nowIso,
    updated_at: nowIso,
  };
}

/** Patch for a user correction: new wording becomes a confirmed fact. */
export function correctionPatch(
  edit: { title?: string; content?: string; category?: CompanionMemoryCategory; project?: string },
  nowIso: string
): Partial<CompanionMemoryRecord> {
  const patch: Partial<CompanionMemoryRecord> = { ...confirmPatch(nowIso) };
  if (edit.title !== undefined) patch.title = edit.title.trim().slice(0, 180);
  if (edit.content !== undefined) patch.content = edit.content.trim().slice(0, 1500);
  if (edit.category !== undefined) patch.category = edit.category;
  if (edit.project !== undefined) patch.project = edit.project || undefined;
  return patch;
}

export function outdatedPatch(nowIso: string): Partial<CompanionMemoryRecord> {
  return { status: 'outdated', updated_at: nowIso };
}

/**
 * Decide how an AI-extracted candidate is stored. It always becomes a reviewable suggestion;
 * it is skipped if it duplicates anything already known, and it never supersedes a fact.
 */
export function planExtractedCandidate(
  candidate: { category: CompanionMemoryCategory; title: string; content: string },
  existing: CompanionMemoryRecord[],
  similarity: (a: string, b: string) => number
): { action: 'skip_duplicate'; existingId: string } | { action: 'suggest'; relatedId?: string } {
  let relatedId: string | undefined;
  for (const prev of existing) {
    if (prev.status === 'archived') continue;
    const sim = similarity(`${candidate.title} ${candidate.content}`, `${prev.title} ${prev.content}`);
    if (sim >= 0.78 && prev.category === candidate.category) return { action: 'skip_duplicate', existingId: prev.id };
    if (sim >= 0.34 && prev.category === candidate.category && !relatedId) relatedId = prev.id;
  }
  return { action: 'suggest', relatedId };
}

export interface MemoryContext {
  facts: string[];
  stale: string[];
  unconfirmed: string[];
}

/** Evidence-labelled memory lines for the system prompt. */
export function buildMemoryContext(
  relevantFacts: CompanionMemoryRecord[],
  relevantSuggestions: CompanionMemoryRecord[],
  now: Date = new Date()
): MemoryContext {
  const line = (m: CompanionMemoryRecord, label: string) =>
    `- [${label} · ${m.category}${m.project ? ` · ${m.project}` : ''}] ${m.title}: ${m.content}`;
  const facts: string[] = [];
  const stale: string[] = [];
  for (const m of relevantFacts) {
    const cls = memoryEvidenceClass(m);
    if (needsReverification(m, now)) stale.push(line(m, 'verified, not re-checked in 90+ days'));
    else facts.push(line(m, cls === 'observed' ? 'observed in app data' : 'user-confirmed'));
  }
  const unconfirmed = relevantSuggestions.slice(0, 3).map((m) => line(m, 'AI suggestion — unconfirmed'));
  return { facts, stale, unconfirmed };
}

// ── Cloud mapping ────────────────────────────────────────────────────────────
// The cloud table does not yet store new categories, origin, last_verified_at, visibility or the
// suggested/outdated states. These two functions keep that information intact across sync.

const CATEGORY_FALLBACK: Partial<Record<CompanionMemoryCategory, CompanionMemoryCategory>> = {
  profile: 'preference',
  technical_interest: 'learning',
  skill: 'learning',
  commitment: 'unfinished_task',
  habit: 'workflow',
  reflection: 'learning',
  challenge: 'unfinished_task',
  lesson: 'learning',
};

/** Returns the row to upload, or null when it must stay on this device (unconfirmed suggestions, private). */
export function toCloudMemory(m: CompanionMemoryRecord): Record<string, unknown> | null {
  if (memoryEvidenceClass(m) === 'suggestion' || m.visibility === 'private') return null;
  const tags = (m.tags || []).filter((t) => !t.startsWith('cat:') && !t.startsWith('state:') && !t.startsWith('verified:'));
  let category = m.category;
  if (!LEGACY_CLOUD_CATEGORIES.includes(category)) {
    tags.push(`cat:${category}`);
    category = CATEGORY_FALLBACK[category] || 'learning';
  }
  let status: string = m.status;
  if (m.status === 'outdated') {
    tags.push('state:outdated');
    status = 'archived';
  }
  if (m.last_verified_at) tags.push(`verified:${m.last_verified_at.slice(0, 10)}`);
  const { origin: _o, last_verified_at: _l, visibility: _v, ...rest } = m;
  return { ...rest, category, status, tags: tags.slice(0, 12) };
}

/** Merge a cloud row into the local record without losing local-only fields. */
export function fromCloudMemory(remote: Record<string, any>, local?: CompanionMemoryRecord): CompanionMemoryRecord {
  const clean: Record<string, any> = {};
  for (const [k, v] of Object.entries(remote)) {
    if (v !== null && v !== undefined && k !== 'embedding' && k !== 'user_id') clean[k] = v;
  }
  const tags: string[] = Array.isArray(clean.tags) ? clean.tags : [];
  const catTag = tags.find((t) => t.startsWith('cat:'));
  if (catTag) clean.category = catTag.slice(4);
  if (tags.includes('state:outdated')) clean.status = 'outdated';
  const verTag = tags.find((t) => t.startsWith('verified:'));
  clean.tags = tags.filter((t) => !t.startsWith('cat:') && !t.startsWith('state:') && !t.startsWith('verified:'));

  const merged = { ...(local || {}), ...clean } as CompanionMemoryRecord;
  if (local?.origin) merged.origin = local.origin;
  if (local?.visibility) merged.visibility = local.visibility;
  const remoteVerified = verTag ? `${verTag.slice(9)}T00:00:00.000Z` : undefined;
  const localVerified = local?.last_verified_at;
  merged.last_verified_at =
    localVerified && remoteVerified
      ? localVerified > remoteVerified ? localVerified : remoteVerified
      : localVerified || remoteVerified;
  if (merged.verified_by_user && !merged.origin) merged.origin = 'user_confirmed';
  return merged;
}
