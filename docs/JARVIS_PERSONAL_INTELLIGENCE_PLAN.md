# JARVIS — Personal Intelligence System: audit & phased plan

Goal: turn the existing JARVIS companion into a thinking partner, growth coach, strategist, research mentor and
accountability system — by **extending** what exists, not adding a parallel stack.

## 1. Audit — what already exists (reuse, don't duplicate)

| Spec need | Existing piece | Verdict |
|---|---|---|
| Central chat + streaming | `CompanionService.sendCompanionMessage` → `AIGateway.streamPrompt` → `api/ai/chat.ts` (auth, provider routing, fallbacks, SSE) | Reuse as the orchestrator's model path |
| Providers (Gemini, Ollama, OpenAI, Anthropic, OpenRouter, HF) | `api/_lib/aiProviderAdapters.ts`, `aiVaultAndRouter.ts`, `localAgentClient.ts`, `local-agent/` | Reuse unchanged |
| Agent registry + routing | `src/lib/companionAgents.ts` (`COMPANION_AGENTS`, `selectCompanionAgent`) | Extend with 4 new specialists |
| Permission levels | `classifyCompanionActionTier` (automatic / approval_required / restricted) + `executeOrProposeAction` | Reuse; matches spec §12 |
| Audit log | `companion_timeline` (Dexie + Supabase, RLS) | Reuse for every JARVIS action |
| Personal memory | `companion_memories` (Dexie + Supabase pgvector, RLS, categories, `verified_by_user`, confidence, durability, status) | Extend: categories, origin, last-verified, suggested/outdated states |
| Memory extraction | `memoryExtractor.ts` | **Fix**: auto-extracted memories were saved as active facts and could supersede verified ones |
| System prompt | `companionIdentity.buildJarvisSystemPrompt` | Extend: evidence-labelled memory sections + mode protocols |
| Goals, milestones, habits, focus | Dexie `goals`, `goal_milestones`, `habits`, `habit_logs`, `focus_sessions` (cloud-synced via `lifeSync`) | Reuse as evidence |
| Tasks | `TaskService` (single persistence + sync path) | Reuse; add a local task-event log for postponement evidence |
| Reflections / decisions / lessons | `notes` with `kind` (Memory Vault Journal), Daily Shutdown modal | Reuse as journal evidence |
| Briefing | `executiveBriefing.ts` | Keep; new deterministic daily/evening/weekly evidence engine feeds it |
| Notifications | `ReminderEngine` + `notificationRules` (prefs, quiet hours, dedupe) | Reuse in Phase 3 |
| UI | `BuddyPage` (`/buddy`): chat, timeline, memory studio, provider gateway | Add a JARVIS view switcher; chat becomes the "Talk" view |

## 2. Design rules (from the spec, enforced in code + tests)

- **Evidence classes**: every memory is `verified` (user-confirmed), `observed` (from app data/integrations),
  `suggestion` (AI-generated, pending review) or `outdated`. Only verified/observed memories reach prompts as facts;
  suggestions are listed separately as unconfirmed, and never supersede a verified memory.
- **No invented history**: briefings and reviews are computed from records; empty data is reported as empty.
  Every metric has a written formula and lists its evidence.
- **Postponement ≠ reschedule**: a task moved later ≥ 2 times is flagged for a "why" conversation.
- **Thinking Gym** scores the reasoning process on a 7-criterion rubric (1–5 each); history comes only from stored assessments.
- **Autonomy**: analysis/drafting automatic; record changes need approval; destructive, financial, security,
  deployment and robot control are restricted. JARVIS never decides for the user.

## 3. Phases

**Phase 1 — Core intelligence (this pass)**
- Memory policy module (evidence classes, confirm/correct/outdate, staleness, prompt context) + extraction fix.
- 4 new specialist agents (Thinking Partner, Growth Coach, Strategic Planner, Accountability) + Research Mentor upgrade.
- 8 conversation modes mapped to agents + reasoning protocols (Talk, Think, Challenge, Plan day, Review, Research, Train, Reflect).
- Evidence engine: morning briefing, evening review, weekly report, neglected projects, repeated postponements, overcommitment.
- Local task-event log for postponement evidence.
- Thinking Gym engine: exercise bank × 4 difficulty levels, rubric, adaptive difficulty, assessment history.
- Tests for memory correctness, retrieval, routing, task lifecycle evidence, permissions, gym scoring.

**Phase 2 — JARVIS views (this pass)**
- `/buddy` view switcher: Talk (existing chat + modes), Daily Briefing, Thinking Gym, Memory review, Weekly Intelligence, Activity.

**Phase 3 — next**
- Decision journal with review dates and outcome scoring; recurring-pattern detection across journal entries (with shown evidence).
- Permission-based proactive notifications (briefing, inactivity, missed commitments) with per-source toggles + pause.
- Supabase migration for new memory columns/categories and cloud sync of gym assessments + task events.
- Voice input in Talk mode via existing voice capture; research mentor literature tools via `researchConnectors`.

## 4. Known limits

- New memory categories, origin and last-verified fields are local until the Phase 3 migration is applied to Supabase
  (confirmed memories with new categories sync under the nearest legacy category, original kept as a `cat:` tag).
- Task events and gym assessments are stored on this device only until Phase 3.
- Gym evaluation needs a configured AI provider; offline, JARVIS offers the rubric for self-assessment and says so.
