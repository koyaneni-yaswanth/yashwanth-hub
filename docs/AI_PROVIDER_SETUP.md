# AI Provider Setup & Configuration Guide — Yashwanth Hub

Yashwanth Hub supports **6 AI providers** through one unified server-side gateway (`api/ai/chat.ts` + `api/_lib/aiProviderAdapters.ts`) plus a local runtime bridge for **Ollama**.

> **Important:** You do **not** need to configure all 6 providers for the app to work. **Google Gemini (`GEMINI_API_KEY`)** is already active in Production and powers JARVIS out of the box.

---

## 1. Environment Variables (Server-Side Only)

Never prefix provider API keys with `VITE_`. Add them in **Vercel → Project Settings → Environment Variables** (or encrypted per-user inside the in-app **Provider Gateway Modal** when `AI_VAULT_ENCRYPTION_KEY` is set):

| Provider | Env Variable | Required? | Where to Create Key |
|---|---|---|---|
| **Google Gemini** | `GEMINI_API_KEY` | **Recommended (Active)** | https://aistudio.google.com/apikey |
| **Anthropic Claude** | `ANTHROPIC_API_KEY` | Optional | https://console.anthropic.com/settings/keys |
| **OpenAI** | `OPENAI_API_KEY` | Optional | https://platform.openai.com/api-keys |
| **OpenRouter** | `OPENROUTER_API_KEY` | Optional | https://openrouter.ai/keys |
| **Hugging Face** | `HUGGINGFACE_API_KEY` (or `HF_TOKEN` alias) | Optional | https://huggingface.co/settings/tokens |
| **Ollama (Local)** | `OLLAMA_BASE_URL` (local/self-hosted only, e.g. `http://127.0.0.1:11434`) | Optional (Local) | Local Ollama install: https://ollama.com |

---

## 2. Adding Variables in Vercel & Environments

1. Open your Vercel project → **Settings → Environment Variables**.
2. Add the desired key (e.g., `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `OPENROUTER_API_KEY`, `HUGGINGFACE_API_KEY`).
3. Select environments:
   - **Production**: live `https://yashwanth-hub.vercel.app`
   - **Preview**: branch/PR previews
   - **Development**: `vercel env pull` for local testing
4. **Redeploy** after changing environment variables (`vercel deploy --prod --yes` or trigger Redeploy in the Vercel dashboard) so serverless functions pick up the new secrets.

---

## 3. Testing Every Provider

- **Health Endpoint:** `GET https://yashwanth-hub.vercel.app/api/ai/chat?action=health`
  Returns live reachability, latency, discovered model count, and circuit breaker state without exposing any secret values.
- **In-App Control Center:** Open **Ask AI** or **JARVIS Buddy** → **Providers** → click **Test Connection** on any provider card to run a live probe and inspect capabilities (`Chat`, `Tools`, `Vision`, `Embeddings`, `Discovery`).
- **Agent Routing:** Use the **Agent Routing & Defaults** tab to assign independent models for JARVIS, Research, Software Development, Robotics, Engineering, Startup, and Documentation agents.

---

## 4. Local Ollama Setup (Windows / WSL)

A Vercel cloud function **cannot** reach `localhost` on your personal Windows machine. Instead, Yashwanth Hub uses a direct **Local Agent / Loopback Bridge** (`src/services/ai/localAgentClient.ts` + `local-agent/`):

1. Install Ollama (`https://ollama.com`) and pull a model (e.g., `ollama pull llama3.2`).
2. Start the local agent (`local-agent/scripts/start_windows.ps1`) and generate/copy your `jlocal_` pairing token (`local-agent/scripts/pair_token.py`).
3. Open **Provider Gateway Modal → Local Runtime & Ollama GPU**, paste your loopback URL (`http://127.0.0.1:8787`) and `jlocal_` token, and click **Connect & Verify**.

---

## 5. Diagnosing Common Errors

| Symptom | Cause | Fix |
|---|---|---|
| Status `NOT CONFIGURED` | Env var not set in Vercel & no user vault key saved | Add key in Vercel Env Vars and redeploy, or save via Provider Modal |
| Status `ERROR` / `401` | Invalid or revoked API key | Regenerate key at provider console and update |
| Status `UNAVAILABLE` / Timeout | Upstream network error or rate limit (`429`) | Wait for circuit breaker reset or switch to another enabled provider |
| Ollama `UNAVAILABLE` | Local Ollama/agent not running on your machine | Start Ollama & `local-agent` on Windows/WSL and verify loopback pairing |
