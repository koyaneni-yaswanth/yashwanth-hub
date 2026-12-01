# Website Audit — Yashwanth Hub (`yashwanth-hub`)

**Audit Date:** 2026-12-01
**Live URL:** https://yashwanth-hub.vercel.app
**Git Branch:** `v4-jarvis-hud` (synced with `main` at `ee420a5`)
**Unrelated Local File Preserved:** `universe-6.0-phase-1.patch` (untracked)

---

## 1. Stack & Architecture Inventory
- **Frontend:** React `19.3.1`, TypeScript `~7.0.2`, Vite `8.3.5`, Tailwind CSS `4.3.4`, `lucide-react`, `three` `0.187.0`.
- **Local-First DB:** Dexie `4.4.7` (`YashwanthHubDB` in `src/db/index.ts`) with **40 tables** (`tasks`, `events`, `meetings`, `travel`, `notes`, `expenses`, `contacts`, `documents`, `areas`, `settings`, `projects`, `notifications`, `ai_logs`, `ai_conversations`, `goals`, `goal_milestones`, `habits`, `habit_logs`, `daily_plans`, `focus_sessions`, `robotics_records`, `companion_memories`, `companion_timeline`, `neo_memories`, `sync_queue`, etc.).
- **Cloud & Auth:** Supabase (`@supabase/supabase-js` `2.118.0`) with 15 SQL migrations in `supabase/migrations/` (owner-only RLS, Realtime, `pgvector` embeddings) + Google Workspace OAuth PKCE (`src/services/google/`).
- **Backend API (`api/`):** 12 Vercel serverless functions (`api/ai/chat.ts`, `api/buddy.ts`, `api/auth/google/callback.ts`, `api/auth/google/token.ts`, `api/automations/dispatch.ts`, `api/cron/process-triggers.ts`, `api/integrations/*.ts`, `api/neosapien/*.ts`) + 17 shared modules in `api/_lib/`. **At Vercel Hobby 12/12 function limit.**
- **Local Agent (`local-agent/`):** Python FastAPI/SQLite/Ollama companion (`jarvis_local/`) with 6 passing `pytest` tests.
- **PWA & Native:** `vite-plugin-pwa` `2.0.0` + Capacitor `8.6.0` (`android/`, `ios/`).

---

## 2. Feature Audit Matrix

| Area | Status | Notes (Observed in Codebase) |
|---|---|---|
| Core Workspace (Tasks, Calendar, Projects, Notes, Goals, Focus) | **IMPLEMENTED** | 31 canonical routes in `src/lib/navigation.ts` (`TAB_TITLES`), Dexie + Supabase sync |
| Sylva-Glass Design Tokens & Fonts | **IMPLEMENTED** | `#0d1014`, `#10151c`, `#e2a45b`, `#5ce3e8`, Syne + Instrument Sans + JetBrains Mono in `index.html` & `src/index.css` |
| 3D Digital Universe (`/universe`) | **IMPLEMENTED** | `UniverseStudioScene.tsx`, `EngineeringModelViewer.tsx` (PiPER + Pawan Shakti CAD, `.STL` export), 10 stations, 2D fallback |
| Scrolltide (`/scrolltide`) | **PARTIALLY IMPLEMENTED** | Currently 5 chapters (`ScrollTideController.ts`, `ScrollTidePage.tsx`); needs upgrade to all 7 chapters + Rover representation |
| Homepage (`/`) Cinematic Identity | **PARTIALLY IMPLEMENTED** | Strong JARVIS 3D HUD (`JarvisScene.tsx`, `HudAiCaptureBar.tsx`), needs cohesive `YASHWANTH — THE ENGINEERING UNIVERSE` hero/entry identity & quick portals to `/scrolltide` & `/universe` without breaking HUD tests |
| JARVIS & AI Workforce (`/buddy`, `/ai-assistant`) | **IMPLEMENTED** | Multi-provider routing (`gemini`, `openrouter`, `anthropic`, `openai`, `huggingface`, `ollama`), voice STT/TTS, tool execution, approvals |
| Higgsfield + MAGI-2 Cinematic Media | **NOT IMPLEMENTED** | No Higgsfield MCP/API integration in workspace; `public/media/cinematic/` not yet created; needs manifest, prompts, storyboards, and non-blocking media component |
| WebGL Lifecycle & Context Loss | **IMPLEMENTED** | Shared `src/lib/webglContext.ts` (`isWebGLAvailable`, `watchContextLoss`, `releaseRenderer`) enforced by `tests/v30_webgl_lifecycle.test.mjs` |
| Automated Tests & E2E | **IMPLEMENTED** | 281 Node tests (`npm.cmd test`), 6 Python tests (`pytest`), 5 Playwright Edge E2E suites |

---

## 3. Gaps Addressed in This Upgrade
1. Upgrade `/scrolltide` from 5 chapters to all **7 required chapters** (`Hero Core`, `Robotics Laboratory`, `Pawan Shakti Energy System`, `AI and JARVIS Core`, `Research Studio`, `Selected Projects`, `Personal Command Center`) plus an **Autonomous Rover** 3D assembly.
2. Add **Higgsfield + MAGI-2** asset plan, manifest (`docs/HIGGSFIELD_ASSET_MANIFEST.md`), `public/media/cinematic/` structure, and a graceful, non-blocking `<CinematicMediaBackdrop />` component with poster/WebGL fallback.
3. Add a subtle, non-disruptive **"Yashwanth — The Engineering Universe"** cinematic identity & quick-launch strip on the Hub Home (`DashboardPage.tsx`) linking directly to `/scrolltide` (7-chapter story), `/universe` (3D Studio), and Projects, while keeping all existing `jarvis_hud_smoke.mjs` assertions intact.
4. Keep `oxlint`, `tsc -b && vite build`, `281+` Node tests, `6` pytest, and all Playwright Edge E2E suites green.
