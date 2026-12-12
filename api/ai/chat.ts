// Vercel Serverless Function: AI Chief of Staff Gateway
// Endpoint: /api/ai/chat (11th serverless function <= 12 Hobby limit)
// Features:
// - GET ?action=tools: exposes structured tool schemas and server provider readiness
// - POST: server-side Gemini / OpenAI / Anthropic tool-calling orchestration over user workspace data,
//   strict factual grounding separating Verified Facts, Estimates, Recommendations & Unknowns,
//   Level 2 write-action previews requiring explicit human approval, and grounded fallback when keys are absent.

export const config = {
  maxDuration: 60,
};

import {
  AI_TOOL_DEFINITIONS,
  buildDeterministicGroundedResponse,
  executeAiTool,
  type ProposedActionPreview,
  type WorkspaceSnapshot,
} from '../_lib/aiTools.ts';
import { isServerSupabaseConfigured, resolveAuthenticatedUser, supabaseServer } from '../_lib/db.ts';
import { listGeminiModels, resolveGeminiModel } from '../_lib/geminiModels.ts';
import { chooseGeminiModels, GEMINI_AUTO, GEMINI_AUTO_PRO } from '../_lib/geminiRanking.ts';
import {
  AI_PROVIDER_REGISTRY,
  buildProviderExecutionChain,
  detectConfiguredProviders,
  getFreeLlmApiBaseUrl,
  probeAllProviders,
  selectRecommendedProvider,
  type CloudOrLocalProviderId,
} from '../_lib/aiProviderAdapters.ts';
import {
  canEncryptUserSecrets,
  encryptProviderSecret,
  extractConfigMap,
  generateCorrelationId,
  loadEffectiveProviderContext,
  maskSecretHint,
  serverCircuitBreaker,
  testSingleProviderAndPersist,
} from '../_lib/aiVaultAndRouter.ts';
import { buildJarvis5RoutePlan, type TaskRouteCategory } from '../../src/lib/modelRouter5.ts';
import { applyCors } from '../_lib/http.ts';
import {
  ProviderError,
  classifyHttpError,
  classifyThrown,
  errorFromResponse,
  linkedTimeoutSignal,
  userFacingProviderMessage,
  withProviderRetries,
} from '../_lib/providerErrors.ts';
import { parseOpenAiCompatibleStream, StreamPayloadError } from '../_lib/openAiCompatStream.ts';
import {
  getHiggsfieldStatus,
  listMediaJobs,
  submitMagi2Generation,
} from '../_lib/higgsfieldMedia.ts';

/** Provider model defaults — configurable via Vercel env vars so ids never go stale. */
const OPENAI_DEFAULT_MODEL = (env: Record<string, string | undefined> = process.env) => (env.OPENAI_MODEL || 'gpt-4o-mini').trim();
const ANTHROPIC_DEFAULT_MODEL = (env: Record<string, string | undefined> = process.env) => (env.ANTHROPIC_MODEL || 'claude-haiku-4-5').trim();
const OPENROUTER_DEFAULT_MODEL = (env: Record<string, string | undefined> = process.env) => (env.OPENROUTER_MODEL || 'openrouter/auto').trim();
const HF_DEFAULT_MODEL = (env: Record<string, string | undefined> = process.env) => (env.HUGGINGFACE_MODEL || 'Qwen/Qwen2.5-72B-Instruct').trim();
const OLLAMA_DEFAULT_MODEL = (env: Record<string, string | undefined> = process.env) => (env.OLLAMA_MODEL || 'llama3.2').trim();
const FREELLMAPI_DEFAULT_MODEL = (env: Record<string, string | undefined> = process.env) => (env.FREELLMAPI_MODEL || 'auto').trim();

/** Per-provider request timeout. Free routers try several upstreams, so they get longer. */
function providerTimeoutMs(provider: CloudOrLocalProviderId, env: Record<string, string | undefined> = process.env): number {
  if (provider === 'freellmapi') return Number(env.FREELLMAPI_TIMEOUT_MS) || 45000;
  if (provider === 'ollama') return 45000;
  return 20000;
}

function toOpenAiTools() {
  return AI_TOOL_DEFINITIONS.map((t) => ({
    type: 'function',
    function: {
      name: t.name,
      description: t.description,
      parameters: t.parameters,
    },
  }));
}

interface SanitizedImagePart {
  name?: string;
  mimeType: string;
  base64: string;
}

function sanitizeImageAttachments(raw: any): SanitizedImagePart[] {
  if (!Array.isArray(raw)) return [];
  const allowed = /^image\/(png|jpeg|jpg|webp|gif)$/i;
  const out: SanitizedImagePart[] = [];
  for (const item of raw.slice(0, 3)) {
    if (!item || typeof item !== 'object') continue;
    let mimeType = String(item.mimeType || '').trim().toLowerCase();
    let base64 = String(item.base64 || '').trim();
    if (!base64 && typeof item.dataUrl === 'string') {
      const m = item.dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/);
      if (m) {
        mimeType = m[1].toLowerCase();
        base64 = m[2];
      }
    }
    if (mimeType === 'image/jpg') mimeType = 'image/jpeg';
    if (!allowed.test(mimeType) || !base64 || base64.length > 5_600_000) continue;
    out.push({
      name: typeof item.name === 'string' ? item.name.slice(0, 80) : undefined,
      mimeType,
      base64,
    });
  }
  return out;
}

function toGeminiFunctionDeclarations() {
  return AI_TOOL_DEFINITIONS.map((t) => ({
    name: t.name,
    description: t.description,
    parameters: {
      type: 'OBJECT',
      properties: Object.fromEntries(
        Object.entries(t.parameters.properties).map(([k, v]) => [
          k,
          {
            type: v.type.toUpperCase(),
            description: v.description,
            ...(v.enum ? { enum: v.enum } : {}),
          },
        ])
      ),
      ...(t.parameters.required ? { required: t.parameters.required } : {}),
    },
  }));
}

function toAnthropicTools() {
  return AI_TOOL_DEFINITIONS.map((t) => ({
    name: t.name,
    description: t.description,
    input_schema: t.parameters,
  }));
}

const CHIEF_OF_STAFF_SYSTEM_PROMPT = `You are JARVIS — Yashwanth's sharp, conversational AI partner (think ChatGPT / Claude) with direct access to his personal workspace.
STYLE & RESPONSE FORMAT:
1. Respond naturally, directly, and practically—lead with the clearest answer, concrete step-by-step plan, code, or draft right away. Use clean Markdown (headings, numbered checklists, code blocks) where helpful.
2. Do NOT force rigid audit headers ("Verified Facts / Targets / Unknowns") on normal questions, coding, brainstorming, or task execution. Only surface workspace status or missing evidence briefly when relevant or asked.
3. Use workspace tools when the user asks about their tasks, projects, blockers, decisions, memories, or schedule. Never invent metrics, test results, TRL progress, or completed milestones—be honest if something isn't in the records.
4. When the user asks to create a task, schedule an event, log a decision, or run an automation, call the corresponding propose_* tool so the UI renders an approval card, and wait for approval before claiming it is saved.`;

async function enrichSnapshotFromServer(
  clientSnapshot: Partial<WorkspaceSnapshot> | undefined,
  userId: string | null,
  dbClient: any
): Promise<WorkspaceSnapshot> {
  const todayISO = clientSnapshot?.todayISO || new Date().toISOString().slice(0, 10);
  const base: WorkspaceSnapshot = {
    todayISO,
    areaFilter: clientSnapshot?.areaFilter,
    projectIdScope: clientSnapshot?.projectIdScope,
    tasks: Array.isArray(clientSnapshot?.tasks) ? clientSnapshot!.tasks : [],
    projects: Array.isArray(clientSnapshot?.projects) ? clientSnapshot!.projects : [],
    notes: Array.isArray(clientSnapshot?.notes) ? clientSnapshot!.notes : [],
    meetings: Array.isArray(clientSnapshot?.meetings) ? clientSnapshot!.meetings : [],
    events: Array.isArray(clientSnapshot?.events) ? clientSnapshot!.events : [],
    documents: Array.isArray(clientSnapshot?.documents) ? clientSnapshot!.documents : [],
    robotics_records: Array.isArray(clientSnapshot?.robotics_records) ? clientSnapshot!.robotics_records : [],
    neo_memories: Array.isArray(clientSnapshot?.neo_memories) ? clientSnapshot!.neo_memories : [],
    automations: Array.isArray(clientSnapshot?.automations) ? clientSnapshot!.automations : [],
  };

  if (userId && (dbClient !== supabaseServer || isServerSupabaseConfigured())) {
    try {
      const [tRes, pRes, nRes, mRes, neoRes] = await Promise.all([
        dbClient.from('tasks').select('*').eq('user_id', userId).limit(50),
        dbClient.from('projects').select('*').eq('user_id', userId).limit(25),
        dbClient.from('notes').select('*').eq('user_id', userId).limit(30),
        dbClient.from('meetings').select('*').eq('user_id', userId).limit(20),
        dbClient.from('neosapien_memories').select('*').eq('user_id', userId).limit(30),
      ]);

      const mergeById = (primary: any[], extra: any[]) => {
        const seen = new Set(primary.map((r) => r.id));
        return [...primary, ...(extra || []).filter((r) => r?.id && !seen.has(r.id))];
      };

      if (tRes.data) base.tasks = mergeById(base.tasks, tRes.data);
      if (pRes.data) base.projects = mergeById(base.projects, pRes.data);
      if (nRes.data) base.notes = mergeById(base.notes, nRes.data);
      if (mRes.data) base.meetings = mergeById(base.meetings, mRes.data);
      if (neoRes.data) {
        const permittedNeo = (neoRes.data || []).filter((m: any) => m.allow_ai_usage !== false && m.privacy_level !== 'private');
        base.neo_memories = mergeById(base.neo_memories, permittedNeo);
      }
    } catch {
      // Non-fatal: continue with client snapshot
    }
  }

  // Grounding Baseline Safety: Ensure verified portfolio projects exist if client snapshot was unseeded
  if (base.projects.length === 0) {
    base.projects = [
      {
        id: 'proj-pawan-baseline',
        title: 'PAWAN SHAKTI — TRL 4 Benchtop to TRL 5 Integrated Test',
        description:
          'Verified baseline: TRL 4 benchtop prototype (wooden frame, PLA blades, planetary gearbox, published Indian patent "Compact Wind Turbine with Planetary Gears"). TRL 6 is NOT reached; target date for TRL 6 is 2027-01-03. Closed-loop integrated testing and structural upgrade pending.',
        area: 'PAWAN SHAKTI',
        status: 'active',
        priority: 'urgent',
        progress: 45,
        target_date: '2027-01-03',
        verification_note:
          'Ground truth baseline: TRL 4 benchtop only. Operational TRL 6 is NOT reached. Closed-loop electrical + aerodynamic test, continuous >= 1 Hz P-v curve CSV, and customer LOIs are NOT yet completed.',
        milestones: [
          { id: 'm1', title: 'Publish Indian Patent: Compact Wind Turbine with Planetary Gears', done: true },
          { id: 'm2', title: 'TRL 4 separate subcomponent benchtop fabrication (wood + PLA baseline)', done: true },
          { id: 'm3', title: 'Closed-loop integrated aerodynamic + generator bench test with continuous >= 1 Hz P-v curve CSV', done: false },
          { id: 'm4', title: 'Advance to TRL 6 field operational demonstration in operational environment', done: false },
        ],
        goals: [
          { id: 'g1', title: 'Achieve verified TRL 5 integrated bench/wind-tunnel demonstration', status: 'in_progress' },
          { id: 'g2', title: 'Target TRL 6 field operational demonstration by 2027-01-03', status: 'planned' },
        ],
        decisions: [
          {
            id: 'd1',
            title: 'Planetary gear architecture patented in India',
            decision: 'Retain compact planetary gearbox topology as primary torque-speed transmission baseline.',
            rationale: 'Backed by published Indian patent specification.',
            author: 'Yashwanth',
          },
        ],
        risks: [
          {
            id: 'r1',
            title: 'Unverified structural durability of wood frame and PLA blades at high RPM',
            severity: 'high',
            mitigation: 'Replace wood/PLA prior to outdoor overspeed testing; run rotor dynamic balance first.',
            status: 'open',
          },
          {
            id: 'r2',
            title: 'No continuous >= 1 Hz time-series P-v logging yet',
            severity: 'high',
            mitigation: 'Wire synchronized tachometer + electrical load DAQ logging CSV before TRL 5 claim.',
            status: 'open',
          },
        ],
        blockers: [
          {
            id: 'b1',
            title: 'Closed-loop integrated aerodynamic + generator bench test has not been executed',
            owner: 'Yashwanth',
            impact: 'Prevents claiming TRL 5 evidence or external technical validation.',
            status: 'open',
          },
        ],
        tags: ['TRL-4-Baseline', 'Target-TRL-5', 'Patent-Published', 'Wind-Hardware'],
      },
      {
        id: 'proj-robotics-baseline',
        title: 'Robotics Lab — AgileX PiPER, 3-Drone Swarm & AWR2944 mmWave',
        description: 'Active robotics engineering workspace covering manipulator control (AgileX PiPER), multi-UAV coordination, and TI AWR2944 radar perception.',
        area: 'IvLabs',
        status: 'active',
        priority: 'high',
        progress: 40,
        verification_note: 'Engineering workspace active; record every hardware run in Experiments Log with exact parameters.',
        milestones: [
          { id: 'rm1', title: 'AgileX PiPER workspace & CAN-bus motion bring-up checklist', done: true },
          { id: 'rm2', title: 'AWR2944 mmWave radar frame capture & range-Doppler verification', done: false },
          { id: 'rm3', title: '3-Drone swarm SITL + hardware-in-loop safety geofence test', done: false },
        ],
        risks: [
          {
            id: 'rr1',
            title: 'Hardware safety incident during multi-axis arm or UAV tether tests',
            severity: 'high',
            mitigation: 'Enforce hardware e-stop verification, prop guards / workspace fence checklist before arming.',
            status: 'open',
          },
        ],
        blockers: [],
        tags: ['Robotics', 'PiPER', 'Swarm', 'AWR2944'],
      },
      {
        id: 'proj-mg-baseline',
        title: 'MG Automation — Industrial PLC Control Panel Delivery',
        description: 'Client PLC panel wiring schematics, 24V DC isolation checks, and commissioning documentation.',
        area: 'MG Automation',
        status: 'active',
        priority: 'medium',
        progress: 25,
        milestones: [
          { id: 'mm1', title: 'Single-line electrical schematic & BOM review', done: false },
          { id: 'mm2', title: 'Factory commissioning sign-off & handover checklist', done: false },
        ],
        risks: [],
        blockers: [],
        tags: ['Automation', 'PLC', 'Industrial'],
      },
    ];
  }

  if (base.tasks.length === 0) {
    base.tasks = [
      {
        id: 't-baseline-1',
        text: 'Finalize IEC 61400-2 safety risk register for wind rotor braking system',
        description: 'Review overspeed protection, mechanical calipers, and emergency resistive dump load.',
        area: 'PAWAN SHAKTI',
        priority: 'high',
        due_date: todayISO,
        done: false,
        starred: true,
        project_id: 'proj-pawan-baseline',
      },
      {
        id: 't-baseline-2',
        text: 'Inspect PLC control cabinet wiring schematics and emergency stop relays',
        description: 'Check 24V DC bus distribution and signal isolation.',
        area: 'MG Automation',
        priority: 'medium',
        due_date: todayISO,
        done: false,
        starred: false,
        project_id: 'proj-mg-baseline',
      },
      {
        id: 't-baseline-3',
        text: 'Calibrate OAK-D stereo camera rig and test visual odometry package in ROS 2',
        area: 'IvLabs',
        priority: 'medium',
        due_date: todayISO,
        done: false,
        starred: false,
        project_id: 'proj-robotics-baseline',
      },
    ];
  }

  return base;
}

async function runGeminiWithTools(
  apiKey: string,
  modelId: string,
  userPrompt: string,
  history: Array<{ role: string; content: string }>,
  systemPrompt: string,
  snapshot: WorkspaceSnapshot,
  fallbackModel: string | null = null,
  images: SanitizedImagePart[] = [],
  fetchImpl: typeof fetch = fetch,
  abortSignal: AbortSignal | null = null
) {
  let activeModel = modelId;

  const contents: any[] = [];
  for (const msg of history.slice(-6)) {
    contents.push({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }],
    });
  }
  const userParts: any[] = [{ text: userPrompt }];
  for (const img of images) {
    userParts.push({ inlineData: { mimeType: img.mimeType, data: img.base64 } });
  }
  contents.push({ role: 'user', parts: userParts });

  const toolCallsTrace: Array<{ tool: string; args: Record<string, any>; summary: string }> = [];
  const proposedActions: ProposedActionPreview[] = [];
  const citations = new Set<string>();
  let totalIn = 0;
  let totalOut = 0;
  let finalText = '';

  for (let round = 0; round < 4; round++) {
    const isGemini25 = /^gemini-2\.5/i.test(activeModel);
    const isPro = /-pro\b/i.test(activeModel);
    const payloadBody = JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents,
      tools: [{ functionDeclarations: toGeminiFunctionDeclarations() }],
      generationConfig: {
        maxOutputTokens: 2048,
        ...(isGemini25 ? { thinkingConfig: { thinkingBudget: isPro ? 512 : 0 } } : {}),
      },
    });

    let resp: Response | null = null;
    let firstErrorMsg = '';
    let firstThrown: any = null;
    try {
      resp = await fetchImpl(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(activeModel)}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: payloadBody,
          signal: linkedTimeoutSignal(/^gemini-3/i.test(activeModel) ? 10000 : 18000, abortSignal),
        }
      );
      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({}));
        firstErrorMsg = errData.error?.message || `HTTP ${resp.status}`;
      }
    } catch (err: any) {
      firstErrorMsg = err?.message || 'Timeout';
      firstThrown = err;
    }
    if (abortSignal?.aborted) throw classifyThrown(firstThrown || new DOMException('aborted', 'AbortError'), 'Gemini');

    // Automatic fallback if primary model timed out or is unavailable (404/503/400/429)
    const shouldFallback =
      fallbackModel &&
      activeModel !== fallbackModel &&
      (!resp || resp.status === 404 || resp.status === 503 || resp.status === 400 || resp.status === 429);
    if (shouldFallback && fallbackModel) {
      activeModel = fallbackModel;
      const fbIsGemini25 = /^gemini-2\.5/i.test(activeModel);
      const fbIsPro = /-pro\b/i.test(activeModel);
      const fbBody = JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents,
        tools: [{ functionDeclarations: toGeminiFunctionDeclarations() }],
        generationConfig: {
          maxOutputTokens: 2048,
          ...(fbIsGemini25 ? { thinkingConfig: { thinkingBudget: fbIsPro ? 512 : 0 } } : {}),
        },
      });
      resp = await fetchImpl(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(activeModel)}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: fbBody,
          signal: linkedTimeoutSignal(18000, abortSignal),
        }
      ).catch((err) => {
        throw classifyThrown(err, 'Gemini');
      });
    }

    if (!resp) {
      throw classifyThrown(firstThrown || new Error(firstErrorMsg || 'Gemini request failed'), 'Gemini');
    }

    if (!resp.ok) {
      const errData = await resp.json().catch(() => ({}));
      const secondErrorMsg = errData.error?.message || `HTTP ${resp.status}`;
      throw classifyHttpError(
        resp.status,
        `[${modelId}: ${firstErrorMsg || 'n/a'}] [${activeModel}: ${secondErrorMsg}]`,
        'Gemini',
        resp.headers?.get?.('retry-after')
      );
    }

    const data = await resp.json();
    totalIn += data.usageMetadata?.promptTokenCount || 0;
    totalOut += data.usageMetadata?.candidatesTokenCount || 0;

    const candidateContent = data.candidates?.[0]?.content;
    const parts = candidateContent?.parts || [];
    const fnCalls = parts.filter((p: any) => p.functionCall);

    if (fnCalls.length === 0) {
      finalText = parts
        .filter((p: any) => !p.thought && typeof p.text === 'string')
        .map((p: any) => p.text)
        .join('\n')
        .trim();
      break;
    }

    contents.push(candidateContent);
    const responseParts: any[] = [];
    for (const part of fnCalls) {
      const fnName = part.functionCall.name;
      const fnArgs = part.functionCall.args || {};
      const exec = executeAiTool(fnName, fnArgs, snapshot);
      toolCallsTrace.push({ tool: exec.tool, args: exec.args, summary: exec.summary });
      exec.citations.forEach((c) => citations.add(c));
      if (exec.proposedAction) proposedActions.push(exec.proposedAction);

      responseParts.push({
        functionResponse: {
          name: fnName,
          response: { summary: exec.summary, result: exec.data },
        },
      });
    }
    contents.push({ role: 'user', parts: responseParts });
  }

  return {
    text: finalText || 'Unable to synthesize response.',
    tokensIn: totalIn,
    tokensOut: totalOut,
    resolvedModelId: activeModel,
    tool_calls: toolCallsTrace,
    proposed_actions: proposedActions,
    citations: Array.from(citations),
  };
}

async function runGeminiStreamingWithTools(
  apiKey: string,
  modelId: string,
  userPrompt: string,
  history: Array<{ role: string; content: string }>,
  systemPrompt: string,
  snapshot: WorkspaceSnapshot,
  fallbackModel: string | null = null,
  onToken?: (delta: string) => void,
  onTool?: (toolMeta: { tool: string; summary: string }) => void,
  fetchImpl: typeof fetch = fetch,
  images: SanitizedImagePart[] = [],
  abortSignal: AbortSignal | null = null
) {
  let activeModel = modelId;
  const contents: any[] = [];
  for (const msg of history.slice(-6)) {
    contents.push({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }],
    });
  }
  const userParts: any[] = [{ text: userPrompt }];
  for (const img of images) {
    userParts.push({ inlineData: { mimeType: img.mimeType, data: img.base64 } });
  }
  contents.push({ role: 'user', parts: userParts });

  const toolCallsTrace: Array<{ tool: string; args: Record<string, any>; summary: string }> = [];
  const proposedActions: ProposedActionPreview[] = [];
  const citations = new Set<string>();
  let totalIn = 0;
  let totalOut = 0;
  let finalText = '';

  for (let round = 0; round < 4; round++) {
    const isGemini25 = /^gemini-2\.5/i.test(activeModel);
    const isPro = /-pro\b/i.test(activeModel);
    const payloadBody = JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents,
      tools: [{ functionDeclarations: toGeminiFunctionDeclarations() }],
      generationConfig: {
        maxOutputTokens: 2048,
        ...(isGemini25 ? { thinkingConfig: { thinkingBudget: isPro ? 512 : 0 } } : {}),
      },
    });

    let resp: Response | null = null;
    let firstErr = '';
    let firstThrown: any = null;
    try {
      resp = await fetchImpl(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(activeModel)}:streamGenerateContent?alt=sse`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: payloadBody,
          signal: linkedTimeoutSignal(/^gemini-3/i.test(activeModel) ? 10000 : 18000, abortSignal),
        }
      );
    } catch (err: any) {
      firstErr = err?.message || 'Timeout';
      firstThrown = err;
    }
    if (abortSignal?.aborted) throw classifyThrown(firstThrown || new DOMException('aborted', 'AbortError'), 'Gemini');

    const shouldFallback =
      fallbackModel &&
      activeModel !== fallbackModel &&
      (!resp || resp.status === 404 || resp.status === 503 || resp.status === 400 || resp.status === 429);
    if (shouldFallback && fallbackModel) {
      activeModel = fallbackModel;
      const fbIsGemini25 = /^gemini-2\.5/i.test(activeModel);
      const fbIsPro = /-pro\b/i.test(activeModel);
      const fbBody = JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents,
        tools: [{ functionDeclarations: toGeminiFunctionDeclarations() }],
        generationConfig: {
          maxOutputTokens: 2048,
          ...(fbIsGemini25 ? { thinkingConfig: { thinkingBudget: fbIsPro ? 512 : 0 } } : {}),
        },
      });
      resp = await fetchImpl(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(activeModel)}:streamGenerateContent?alt=sse`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: fbBody,
          signal: linkedTimeoutSignal(18000, abortSignal),
        }
      ).catch((err) => {
        throw classifyThrown(err, 'Gemini');
      });
    }

    if (!resp) {
      throw classifyThrown(firstThrown || new Error(firstErr || 'Gemini stream failed'), 'Gemini');
    }

    if (!resp.ok) {
      const errData = await resp.json().catch(() => ({}));
      throw classifyHttpError(resp.status, errData.error?.message || `HTTP ${resp.status}`, 'Gemini', resp.headers?.get?.('retry-after'));
    }

    const roundParts: any[] = [];
    const fnCalls: any[] = [];
    let roundText = '';

    const reader = resp.body?.getReader();
    if (reader) {
      const decoder = new TextDecoder();
      let buffer = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() || '';
        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith('data:')) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr || jsonStr === '[DONE]') continue;
          try {
            const chunk = JSON.parse(jsonStr);
            if (chunk.usageMetadata) {
              totalIn = Math.max(totalIn, chunk.usageMetadata.promptTokenCount || 0);
              totalOut += chunk.usageMetadata.candidatesTokenCount || 0;
            }
            const parts = chunk.candidates?.[0]?.content?.parts || [];
            for (const p of parts) {
              roundParts.push(p);
              if (p.functionCall) {
                fnCalls.push(p);
              } else if (!p.thought && typeof p.text === 'string' && p.text.length > 0) {
                roundText += p.text;
                onToken?.(p.text);
              }
            }
          } catch {
            /* ignore partial JSON SSE frames */
          }
        }
      }
    } else {
      const data = await resp.json();
      totalIn += data.usageMetadata?.promptTokenCount || 0;
      totalOut += data.usageMetadata?.candidatesTokenCount || 0;
      const parts = data.candidates?.[0]?.content?.parts || [];
      for (const p of parts) {
        roundParts.push(p);
        if (p.functionCall) fnCalls.push(p);
        else if (typeof p.text === 'string' && p.text.length > 0) {
          roundText += p.text;
          onToken?.(p.text);
        }
      }
    }

    if (fnCalls.length === 0) {
      finalText = roundText.trim();
      break;
    }

    contents.push({ role: 'model', parts: roundParts });
    const responseParts: any[] = [];
    for (const part of fnCalls) {
      const fnName = part.functionCall.name;
      const fnArgs = part.functionCall.args || {};
      const exec = executeAiTool(fnName, fnArgs, snapshot);
      toolCallsTrace.push({ tool: exec.tool, args: exec.args, summary: exec.summary });
      exec.citations.forEach((c) => citations.add(c));
      if (exec.proposedAction) proposedActions.push(exec.proposedAction);
      onTool?.({ tool: exec.tool, summary: exec.summary });
      responseParts.push({
        functionResponse: {
          name: fnName,
          response: { summary: exec.summary, result: exec.data },
        },
      });
    }
    contents.push({ role: 'user', parts: responseParts });
  }

  return {
    text: finalText || 'Unable to synthesize response.',
    tokensIn: totalIn,
    tokensOut: totalOut,
    resolvedModelId: activeModel,
    tool_calls: toolCallsTrace,
    proposed_actions: proposedActions,
    citations: Array.from(citations),
  };
}

function writeSseEvent(res: any, payload: Record<string, any>) {
  const chunk = `data: ${JSON.stringify(payload)}\n\n`;
  if (typeof res.write === 'function') {
    res.write(chunk);
  }
}

function streamTextInChunks(res: any, fullText: string) {
  const tokens = String(fullText || '').match(/\S+\s*/g) || [String(fullText || '')];
  for (let i = 0; i < tokens.length; i += 4) {
    const delta = tokens.slice(i, i + 4).join('');
    writeSseEvent(res, { type: 'token', delta });
  }
}

async function runOpenAiCompatibleWithTools(params: {
  providerLabel: string;
  endpoint: string;
  apiKey?: string;
  extraHeaders?: Record<string, string>;
  modelId: string;
  userPrompt: string;
  history: Array<{ role: string; content: string }>;
  systemPrompt: string;
  snapshot: WorkspaceSnapshot;
  allowToolFallback?: boolean;
  images?: SanitizedImagePart[];
  fetchImpl?: typeof fetch;
  /** When set, the request is streamed and every text delta is passed here as it arrives. */
  onToken?: (delta: string) => void;
  onTool?: (toolMeta: { tool: string; summary: string }) => void;
  timeoutMs?: number;
  abortSignal?: AbortSignal | null;
}) {
  const {
    providerLabel,
    endpoint,
    apiKey,
    extraHeaders,
    modelId,
    userPrompt,
    history,
    systemPrompt,
    snapshot,
    allowToolFallback = false,
    images = [],
    fetchImpl = fetch,
    onToken,
    onTool,
    timeoutMs = 16000,
    abortSignal = null,
  } = params;
  const stream = typeof onToken === 'function';

  const messages: any[] = [{ role: 'system', content: systemPrompt }];
  for (const m of history.slice(-6)) {
    messages.push({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content });
  }
  if (images.length > 0) {
    messages.push({
      role: 'user',
      content: [
        { type: 'text', text: userPrompt },
        ...images.map((img) => ({
          type: 'image_url',
          image_url: { url: `data:${img.mimeType};base64,${img.base64}` },
        })),
      ],
    });
  } else {
    messages.push({ role: 'user', content: userPrompt });
  }

  const toolCallsTrace: Array<{ tool: string; args: Record<string, any>; summary: string }> = [];
  const proposedActions: ProposedActionPreview[] = [];
  const citations = new Set<string>();
  let totalIn = 0;
  let totalOut = 0;
  let finalText = '';
  let includeTools = true;
  let servedModel: string | null = null;

  for (let round = 0; round < 4; round++) {
    const reqBody: Record<string, any> = {
      model: modelId,
      messages,
    };
    if (includeTools) {
      reqBody.tools = toOpenAiTools();
      reqBody.tool_choice = 'auto';
    }
    if (stream) reqBody.stream = true;

    let resp: Response;
    try {
      resp = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(stream ? { Accept: 'text/event-stream' } : {}),
          ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
          ...extraHeaders,
        },
        body: JSON.stringify(reqBody),
        signal: linkedTimeoutSignal(timeoutMs, abortSignal),
      });
    } catch (err) {
      throw classifyThrown(err, providerLabel);
    }

    if (!resp.ok) {
      if (includeTools && allowToolFallback && (resp.status === 400 || resp.status === 422)) {
        // Retry once without OpenAI tools schema for open-weight endpoints that reject tool_choice
        await resp.body?.cancel().catch(() => {});
        includeTools = false;
        round--;
        continue;
      }
      throw await errorFromResponse(resp, providerLabel);
    }

    let msg: any;
    const contentType = resp.headers?.get?.('content-type') || '';
    if (stream && contentType.includes('text/event-stream') && resp.body) {
      let parsed;
      try {
        parsed = await parseOpenAiCompatibleStream(resp.body, onToken);
      } catch (err: any) {
        if (err instanceof StreamPayloadError) {
          throw classifyHttpError(err.status || 502, err.message, providerLabel);
        }
        throw classifyThrown(err, providerLabel);
      }
      totalIn += parsed.usage?.prompt_tokens || 0;
      totalOut += parsed.usage?.completion_tokens || 0;
      servedModel = parsed.model || servedModel;
      msg = {
        role: 'assistant',
        content: parsed.text || null,
        ...(parsed.toolCalls.length ? { tool_calls: parsed.toolCalls } : {}),
      };
    } else {
      // Non-streaming call, or a server that ignored `stream: true`.
      const data = await resp.json().catch(() => {
        throw classifyHttpError(502, 'Invalid JSON response', providerLabel);
      });
      totalIn += data.usage?.prompt_tokens || 0;
      totalOut += data.usage?.completion_tokens || 0;
      servedModel = data.model || servedModel;
      msg = data.choices?.[0]?.message;
      if (stream && typeof msg?.content === 'string' && msg.content && !msg?.tool_calls?.length) {
        onToken?.(msg.content);
      }
    }

    if (!msg?.tool_calls?.length) {
      finalText = msg?.content || '';
      break;
    }

    messages.push(msg);
    for (const tc of msg.tool_calls) {
      const fnName = tc.function?.name;
      let fnArgs = {};
      try {
        fnArgs = tc.function?.arguments ? JSON.parse(tc.function.arguments) : {};
      } catch {
        fnArgs = {};
      }
      const exec = executeAiTool(fnName, fnArgs, snapshot);
      toolCallsTrace.push({ tool: exec.tool, args: exec.args, summary: exec.summary });
      exec.citations.forEach((c) => citations.add(c));
      if (exec.proposedAction) proposedActions.push(exec.proposedAction);
      onTool?.({ tool: exec.tool, summary: exec.summary });

      messages.push({
        role: 'tool',
        tool_call_id: tc.id,
        content: JSON.stringify({ summary: exec.summary, result: exec.data }),
      });
    }
  }

  if (!finalText.trim()) {
    // An empty completion is a provider failure, not an answer: let the gateway fail over.
    throw new ProviderError('UPSTREAM_5XX', `${providerLabel}: empty completion`, { provider: providerLabel, status: 502 });
  }

  return {
    text: finalText,
    tokensIn: totalIn,
    tokensOut: totalOut,
    servedModel,
    tool_calls: toolCallsTrace,
    proposed_actions: proposedActions,
    citations: Array.from(citations),
  };
}

async function runAnthropicWithTools(
  apiKey: string,
  modelId: string,
  userPrompt: string,
  history: Array<{ role: string; content: string }>,
  systemPrompt: string,
  snapshot: WorkspaceSnapshot,
  images: SanitizedImagePart[] = [],
  fetchImpl: typeof fetch = fetch,
  abortSignal: AbortSignal | null = null
) {
  const messages: any[] = [];
  for (const m of history.slice(-6)) {
    messages.push({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content });
  }
  if (images.length > 0) {
    messages.push({
      role: 'user',
      content: [
        ...images.map((img) => ({
          type: 'image',
          source: { type: 'base64', media_type: img.mimeType, data: img.base64 },
        })),
        { type: 'text', text: userPrompt },
      ],
    });
  } else {
    messages.push({ role: 'user', content: userPrompt });
  }

  const toolCallsTrace: Array<{ tool: string; args: Record<string, any>; summary: string }> = [];
  const proposedActions: ProposedActionPreview[] = [];
  const citations = new Set<string>();
  let totalIn = 0;
  let totalOut = 0;
  let finalText = '';

  for (let round = 0; round < 4; round++) {
    const resp = await fetchImpl('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: modelId,
        max_tokens: 1500,
        system: systemPrompt,
        tools: toAnthropicTools(),
        messages,
      }),
      signal: linkedTimeoutSignal(20000, abortSignal),
    }).catch((err) => {
      throw classifyThrown(err, 'Anthropic');
    });

    if (!resp.ok) {
      throw await errorFromResponse(resp, 'Anthropic');
    }

    const data = await resp.json();
    totalIn += data.usage?.input_tokens || 0;
    totalOut += data.usage?.output_tokens || 0;

    const blocks = data.content || [];
    const toolUses = blocks.filter((b: any) => b.type === 'tool_use');
    if (toolUses.length === 0) {
      finalText = blocks
        .filter((b: any) => b.type === 'text')
        .map((b: any) => b.text)
        .join('\n')
        .trim();
      break;
    }

    messages.push({ role: 'assistant', content: blocks });
    const toolResults: any[] = [];
    for (const tu of toolUses) {
      const exec = executeAiTool(tu.name, tu.input || {}, snapshot);
      toolCallsTrace.push({ tool: exec.tool, args: exec.args, summary: exec.summary });
      exec.citations.forEach((c) => citations.add(c));
      if (exec.proposedAction) proposedActions.push(exec.proposedAction);

      toolResults.push({
        type: 'tool_result',
        tool_use_id: tu.id,
        content: JSON.stringify({ summary: exec.summary, result: exec.data }),
      });
    }
    messages.push({ role: 'user', content: toolResults });
  }

  return {
    text: finalText || 'Unable to synthesize response.',
    tokensIn: totalIn,
    tokensOut: totalOut,
    tool_calls: toolCallsTrace,
    proposed_actions: proposedActions,
    citations: Array.from(citations),
  };
}

function modelForProvider(providerId: CloudOrLocalProviderId, requestedModel: string): string {
  const req = requestedModel.trim();
  if (providerId === 'gemini') {
    return req.startsWith('gemini-') || !req || req === 'auto-fastest'
      ? req === 'auto-fastest'
        ? (process.env.GEMINI_MODEL || GEMINI_AUTO).trim()
        : req || (process.env.GEMINI_MODEL || GEMINI_AUTO).trim()
      : (process.env.GEMINI_MODEL || GEMINI_AUTO).trim();
  }
  if (providerId === 'openrouter') {
    return req.includes('/') && !req.startsWith('freellmapi/') ? req : OPENROUTER_DEFAULT_MODEL();
  }
  if (providerId === 'openai') {
    return /^(gpt-|o[134])/.test(req) ? req : OPENAI_DEFAULT_MODEL();
  }
  if (providerId === 'anthropic') {
    return req.startsWith('claude-') ? req : ANTHROPIC_DEFAULT_MODEL();
  }
  if (providerId === 'huggingface') {
    return req.includes('/') && !req.startsWith('freellmapi/') ? req : HF_DEFAULT_MODEL();
  }
  if (providerId === 'freellmapi') {
    // UI selections arrive as "freellmapi/<model>"; anything else uses the router's own choice.
    return req.startsWith('freellmapi/') && req.length > 'freellmapi/'.length
      ? req.slice('freellmapi/'.length)
      : FREELLMAPI_DEFAULT_MODEL();
  }
  if (providerId === 'ollama') {
    return req && !req.startsWith('gemini-') && !req.startsWith('claude-') && !req.startsWith('gpt-') && !req.startsWith('freellmapi/') && req !== 'auto-fastest'
      ? req
      : OLLAMA_DEFAULT_MODEL();
  }
  return req;
}

async function generateTextEmbedding(
  text: string,
  requestedProvider: string,
  env: Record<string, string | undefined>
): Promise<{ ok: true; provider: string; model: string; embedding: number[] } | { ok: false; error: string }> {
  const geminiKey = (env.GEMINI_API_KEY || '').trim();
  const openaiKey = (env.OPENAI_API_KEY || '').trim();
  const ollamaUrl = (env.OLLAMA_BASE_URL || '').trim().replace(/\/$/, '');

  if ((requestedProvider === 'gemini' || requestedProvider === 'auto' || !requestedProvider) && geminiKey) {
    const resp = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/text-embedding-004:embedContent',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey },
        body: JSON.stringify({ content: { parts: [{ text }] } }),
        signal: AbortSignal.timeout(10000),
      }
    );
    if (resp.ok) {
      const data = await resp.json();
      if (Array.isArray(data.embedding?.values)) {
        return { ok: true, provider: 'gemini', model: 'text-embedding-004', embedding: data.embedding.values };
      }
    }
  }

  if ((requestedProvider === 'openai' || requestedProvider === 'auto' || !requestedProvider) && openaiKey) {
    const resp = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${openaiKey}` },
      body: JSON.stringify({ model: 'text-embedding-3-small', input: text, dimensions: 768 }),
      signal: AbortSignal.timeout(10000),
    });
    if (resp.ok) {
      const data = await resp.json();
      const vec = data.data?.[0]?.embedding;
      if (Array.isArray(vec)) {
        return { ok: true, provider: 'openai', model: 'text-embedding-3-small', embedding: vec };
      }
    }
  }

  if ((requestedProvider === 'ollama' || requestedProvider === 'auto') && ollamaUrl) {
    const resp = await fetch(`${ollamaUrl}/api/embed`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: process.env.OLLAMA_EMBED_MODEL || 'nomic-embed-text', input: text }),
      signal: AbortSignal.timeout(10000),
    });
    if (resp.ok) {
      const data = await resp.json();
      const vec = data.embeddings?.[0];
      if (Array.isArray(vec)) {
        return { ok: true, provider: 'ollama', model: process.env.OLLAMA_EMBED_MODEL || 'nomic-embed-text', embedding: vec };
      }
    }
  }

  return {
    ok: false,
    error: `Embeddings unavailable for provider "${requestedProvider || 'auto'}". Configure GEMINI_API_KEY, OPENAI_API_KEY, or OLLAMA_BASE_URL.`,
  };
}

export function createAiChatHandler(
  dbClient: any = supabaseServer,
  customFetch?: typeof fetch
) {
  return async function handler(req: any, res: any) {
    const fetchImpl = customFetch ?? fetch;
    applyCors(req, res, 'GET, POST, OPTIONS');

    if (req.method === 'OPTIONS') {
      return res.status(200).end();
    }

    const requestId =
      typeof req.headers?.['x-request-id'] === 'string' && req.headers['x-request-id'].trim()
        ? req.headers['x-request-id'].trim()
        : generateCorrelationId();
    if (typeof res.setHeader === 'function') {
      res.setHeader('X-Request-Id', requestId);
    }

    const envProviders = detectConfiguredProviders(process.env);
    const actionParam = Array.isArray(req.query?.action) ? req.query.action[0] : req.query?.action;

    if (req.method === 'GET') {
      if (actionParam === 'health') {
        let effectiveEnv = process.env as Record<string, string | undefined>;
        try {
          const auth = await resolveAuthenticatedUser(req, dbClient);
          if (auth.authenticated && auth.userId) {
            const ctx = await loadEffectiveProviderContext((auth as any).client || dbClient, auth.userId, process.env);
            effectiveEnv = ctx.effectiveEnv;
          }
        } catch {
          /* unauthenticated public health stays env-only */
        }
        const reports = await probeAllProviders(effectiveEnv, fetchImpl);
        const recommendation = selectRecommendedProvider(reports);
        return res.status(200).json({
          success: true,
          requestId,
          configuredProviders: detectConfiguredProviders(effectiveEnv),
          providers: reports,
          recommended: recommendation,
          circuitBreakers: serverCircuitBreaker.snapshot(),
          vaultEncryptionReady: canEncryptUserSecrets(process.env),
          timestamp: new Date().toISOString(),
        });
      }

      if (actionParam === 'media_status') {
        return res.status(200).json(getHiggsfieldStatus(process.env));
      }

      if (actionParam === 'media_jobs') {
        // Job list includes prompts: never public.
        const jobsAuth = await resolveAuthenticatedUser(req, dbClient);
        if (!jobsAuth.authenticated) {
          return res.status(401).json({ error: 'Sign in to view media jobs.', code: 'auth_required' });
        }
        return res.status(200).json({ success: true, jobs: listMediaJobs() });
      }

      if (actionParam === 'providers') {
        const auth = await resolveAuthenticatedUser(req, dbClient);
        if (!auth.authenticated || !auth.userId) {
          return res.status(401).json({ error: 'Sign in to inspect provider credentials.', code: 'auth_required' });
        }
        const activeDb = (auth as any).client || dbClient;
        const ctx = await loadEffectiveProviderContext(activeDb, auth.userId, process.env);
        return res.status(200).json({
          success: true,
          requestId,
          configs: ctx.configs,
          vaultEncryptionReady: canEncryptUserSecrets(process.env),
          circuitBreakers: serverCircuitBreaker.snapshot(),
        });
      }

      const geminiKeyForList = (process.env.GEMINI_API_KEY || '').trim();
      const available = geminiKeyForList ? await listGeminiModels(geminiKeyForList) : null;
      const flash = chooseGeminiModels(available, (process.env.GEMINI_MODEL || GEMINI_AUTO).trim());
      const pro = chooseGeminiModels(available, GEMINI_AUTO_PRO);
      const defaultGeminiModel = flash.primary;
      return res.status(200).json({
        success: true,
        tools: AI_TOOL_DEFINITIONS,
        configuredProviders: envProviders,
        providerCapabilities: AI_PROVIDER_REGISTRY,
        defaultGeminiModel,
        supportedModels: [
          { provider: 'gemini', modelId: GEMINI_AUTO, resolvesTo: flash.primary, displayName: 'Gemini Flash (best available)', isDefault: true },
          { provider: 'gemini', modelId: GEMINI_AUTO_PRO, resolvesTo: pro.primary, displayName: 'Gemini Pro (best available)' },
          { provider: 'openrouter', modelId: OPENROUTER_DEFAULT_MODEL(), displayName: 'OpenRouter Auto (OPENROUTER_API_KEY)' },
          { provider: 'openai', modelId: OPENAI_DEFAULT_MODEL(), displayName: 'OpenAI (OPENAI_MODEL)' },
          { provider: 'anthropic', modelId: ANTHROPIC_DEFAULT_MODEL(), displayName: 'Claude (ANTHROPIC_MODEL)' },
          { provider: 'huggingface', modelId: HF_DEFAULT_MODEL(), displayName: 'Hugging Face Router (HF_TOKEN)' },
          { provider: 'ollama', modelId: OLLAMA_DEFAULT_MODEL(), displayName: 'Ollama Local (OLLAMA_BASE_URL)' },
          { provider: 'freellmapi', modelId: `freellmapi/${FREELLMAPI_DEFAULT_MODEL()}`, displayName: 'FreeLLMAPI Free Router (FREELLMAPI_API_KEY)' },
        ],
        availableGeminiModels: available,
        timestamp: new Date().toISOString(),
      });
    }

    if (req.method !== 'POST') {
      return res.status(405).json({ error: 'Method Not Allowed' });
    }

    const startTime = Date.now();
    let streamStarted = false;

    // Cancels every upstream provider call when the browser disconnects or the user presses stop.
    const clientAbort = new AbortController();
    if (typeof res.on === 'function') {
      res.on('close', () => {
        if (!res.writableEnded) clientAbort.abort();
      });
    }

    try {
      const body = req.body || {};

      if (actionParam === 'media_generate' || body.action === 'media_generate') {
        // Media generation spends paid credits: signed-in users (or the cron secret) only.
        const mediaAuth = await resolveAuthenticatedUser(req, dbClient);
        if (!mediaAuth.authenticated) {
          return res.status(401).json({ error: 'Sign in to generate media.', code: 'auth_required' });
        }
        const result = await submitMagi2Generation(body, process.env);
        return res.status(result.status).json(result.body);
      }

      if (actionParam === 'provider_config' || body.action === 'provider_config') {
        const auth = await resolveAuthenticatedUser(req, dbClient);
        if (!auth.authenticated || !auth.userId) {
          return res.status(401).json({ error: 'Sign in to configure AI providers.', code: 'auth_required' });
        }
        const provider = String(body.provider || '') as CloudOrLocalProviderId;
        if (!Object.prototype.hasOwnProperty.call(AI_PROVIDER_REGISTRY, provider)) {
          return res.status(400).json({ error: `Unsupported provider "${provider}".` });
        }
        const activeDb = (auth as any).client || dbClient;
        const updates: Record<string, any> = {
          user_id: auth.userId,
          provider,
          updated_at: new Date().toISOString(),
        };
        if (typeof body.enabled === 'boolean') updates.enabled = body.enabled;
        if (typeof body.selectedModel === 'string') {
          updates.selected_model = body.selectedModel.trim() || null;
        }
        if (provider === 'ollama' && typeof body.baseUrl === 'string') {
          updates.base_url = body.baseUrl.trim() || null;
        }
        if (body.clearKey === true) {
          updates.encrypted_api_key = null;
          updates.key_hint = null;
        } else if (typeof body.apiKey === 'string' && body.apiKey.trim()) {
          if (!canEncryptUserSecrets(process.env)) {
            return res.status(400).json({
              error: 'Cannot encrypt API key: set AI_VAULT_ENCRYPTION_KEY or SUPABASE_SERVICE_ROLE_KEY on Vercel.',
            });
          }
          updates.encrypted_api_key = encryptProviderSecret(body.apiKey.trim(), process.env);
          updates.key_hint = maskSecretHint(body.apiKey.trim());
        }
        const { error: upErr } = await activeDb.from('provider_credentials').upsert(updates, { onConflict: 'user_id,provider' });
        if (upErr) {
          return res.status(500).json({ error: `Failed saving provider configuration: ${upErr.message}` });
        }
        return res.status(200).json({
          success: true,
          requestId,
          provider,
          message: `Saved ${AI_PROVIDER_REGISTRY[provider].name} configuration securely.`,
        });
      }

      if (actionParam === 'provider_test' || body.action === 'provider_test') {
        const auth = await resolveAuthenticatedUser(req, dbClient);
        if (!auth.authenticated || !auth.userId) {
          return res.status(401).json({ error: 'Sign in to test provider connections.', code: 'auth_required' });
        }
        const provider = String(body.provider || '') as CloudOrLocalProviderId;
        if (!Object.prototype.hasOwnProperty.call(AI_PROVIDER_REGISTRY, provider)) {
          return res.status(400).json({ error: `Unsupported provider "${provider}".` });
        }
        const activeDb = (auth as any).client || dbClient;
        const ctx = await loadEffectiveProviderContext(activeDb, auth.userId, process.env);
        const report = await testSingleProviderAndPersist({
          db: activeDb,
          userId: auth.userId,
          provider,
          effectiveEnv: ctx.effectiveEnv,
          fetchImpl,
        });
        return res.status(200).json({ success: true, requestId, report });
      }

      if (body.action === 'embed' || actionParam === 'embed') {
        const auth = await resolveAuthenticatedUser(req, dbClient);
        if (!auth.authenticated) {
          return res.status(401).json({ error: 'Sign in to generate embeddings.', code: 'auth_required' });
        }
        const embedText = String(body.text || body.prompt || '').trim();
        if (!embedText) {
          return res.status(400).json({ error: 'Text is required for embeddings.' });
        }
        const embedRes = await generateTextEmbedding(embedText, String(body.provider || 'auto'), process.env);
        if (!embedRes.ok) {
          return res.status(422).json({ success: false, unsupported: true, error: embedRes.error });
        }
        return res.status(200).json({ success: true, ...embedRes, latencyMs: Date.now() - startTime });
      }

      const prompt = String(body.prompt || '').trim();
      if (!prompt) {
        return res.status(400).json({ error: 'Prompt is required.' });
      }

      const auth = await resolveAuthenticatedUser(req, dbClient);
      // The model calls spend the owner's provider keys: signed-in users (or the cron secret) only.
      if (!auth.authenticated) {
        return res.status(401).json({
          error: 'Sign in to use the AI assistant.',
          code: 'auth_required',
        });
      }
      const activeDb = (auth as any).client || dbClient;
      const providerCtx = await loadEffectiveProviderContext(activeDb, auth.userId, process.env);
      const effectiveEnv = providerCtx.effectiveEnv;
      const activeConfigMap =
        dbClient === supabaseServer || auth.userId
          ? detectConfiguredProviders(effectiveEnv)
          : extractConfigMap(providerCtx.configs);

      const images = sanitizeImageAttachments(body.images);
      const history = Array.isArray(body.history) ? body.history : [];
      const projectId = body.projectId ? String(body.projectId) : undefined;
      const mode = String(body.mode || 'personal');
      const snapshot = await enrichSnapshotFromServer(body.workspaceSnapshot, auth.userId, activeDb);

      const requestedProvider = String(body.provider || 'auto');
      const requestedModel = String(body.modelId || '');
      const projectScopeNote = projectId
        ? `\nFocused Project ID: ${projectId}. Prioritize this project when resolving context.`
        : '';
      const systemPrompt = `${CHIEF_OF_STAFF_SYSTEM_PROMPT}\nMode: ${mode}.${projectScopeNote}${
        body.systemPrompt ? `\nAdditional Instructions: ${body.systemPrompt}` : ''
      }`;

      const routePlan = buildJarvis5RoutePlan({
        prompt,
        requestedProvider: requestedProvider as any,
        explicitCategory: body.routeCategory as TaskRouteCategory | undefined,
        hasImageInput: Boolean(body.hasImageInput) || images.length > 0,
        hasAudioInput: Boolean(body.hasAudioInput),
        requiresTools: body.requiresTools !== false,
        privateOfflineOnly: Boolean(body.privateOfflineOnly),
        allowCloudFallbackWhenLocalDown: Boolean(body.allowCloudFallback),
        configured: activeConfigMap,
        enabledProviders: providerCtx.enabledProviders,
        breaker: dbClient === supabaseServer ? serverCircuitBreaker : undefined,
      });

      // Private/offline requests never leave the local provider set, even when nothing local is up.
      const privacyLocked = Boolean(body.privateOfflineOnly);
      const executionChain =
        routePlan.fallbackChain.length > 0 || privacyLocked
          ? routePlan.fallbackChain
          : buildProviderExecutionChain(requestedProvider, activeConfigMap);
      const wantsStream =
        body.stream === true ||
        (typeof req.headers?.accept === 'string' && req.headers.accept.includes('text/event-stream'));

      if (wantsStream) {
        if (typeof res.setHeader === 'function') {
          res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
          res.setHeader('Cache-Control', 'no-cache, no-transform');
          res.setHeader('Connection', 'keep-alive');
          res.setHeader('X-Accel-Buffering', 'no');
        }
        res.statusCode = 200;
        streamStarted = true;
      }

      let lastError: ProviderError | null = null;
      const tried: string[] = [];
      const failureReasons: string[] = [];
      // Keep a margin under maxDuration (60s) so the grounded fallback can still be sent.
      const deadlineMs = startTime + 52000;

      for (const candidateProvider of executionChain) {
        if (clientAbort.signal.aborted) break;
        if (Date.now() >= deadlineMs) break;
        tried.push(candidateProvider);
        const userDefaultModel = providerCtx.selectedModels[candidateProvider];
        const modelId = modelForProvider(candidateProvider, requestedModel || userDefaultModel || '');
        let resolvedModelId = modelId;
        let tokensEmitted = false;

        const emitToken = (delta: string) => {
          tokensEmitted = true;
          writeSseEvent(res, { type: 'token', delta });
        };
        const emitTool = (toolMeta: { tool: string; summary: string }) => writeSseEvent(res, { type: 'tool', ...toolMeta });
        const remainingMs = () => Math.max(5000, deadlineMs - Date.now());
        const timeoutFor = (p: CloudOrLocalProviderId) => Math.min(providerTimeoutMs(p, effectiveEnv), remainingMs());

        const runAttempt = async (): Promise<any> => {
          if (candidateProvider === 'gemini') {
            const geminiKey = (effectiveEnv.GEMINI_API_KEY || '').trim();
            const normalizedReq = /^gemini-2\.5-/i.test(modelId) ? GEMINI_AUTO : modelId;
            const resolved = await resolveGeminiModel(geminiKey, normalizedReq);
            resolvedModelId = resolved.primary;
            const safeFallback =
              resolved.fallback && !/^gemini-2\.5-/i.test(resolved.fallback)
                ? resolved.fallback
                : resolved.primary !== 'gemini-3.5-flash-lite'
                  ? 'gemini-3.5-flash-lite'
                  : 'gemini-3.5-flash';
            if (wantsStream) {
              try {
                return await runGeminiStreamingWithTools(
                  geminiKey,
                  resolved.primary,
                  prompt,
                  history,
                  systemPrompt,
                  snapshot,
                  safeFallback,
                  emitToken,
                  emitTool,
                  fetchImpl,
                  images,
                  clientAbort.signal
                );
              } catch (streamErr) {
                // If SSE stalled before emitting tokens, fail over cleanly to non-streaming fallback model
                if (tokensEmitted || clientAbort.signal.aborted) throw streamErr;
                resolvedModelId = safeFallback;
                return await runGeminiWithTools(
                  geminiKey,
                  safeFallback,
                  prompt,
                  history,
                  systemPrompt,
                  snapshot,
                  null,
                  images,
                  fetchImpl,
                  clientAbort.signal
                );
              }
            }
            return await runGeminiWithTools(
              geminiKey,
              resolved.primary,
              prompt,
              history,
              systemPrompt,
              snapshot,
              safeFallback,
              images,
              fetchImpl,
              clientAbort.signal
            );
          }
          if (candidateProvider === 'anthropic') {
            const anthropicKey = (effectiveEnv.ANTHROPIC_API_KEY || '').trim();
            return await runAnthropicWithTools(
              anthropicKey,
              modelId,
              prompt,
              history,
              systemPrompt,
              snapshot,
              images,
              fetchImpl,
              clientAbort.signal
            );
          }

          // OpenAI-compatible providers share one adapter with real token streaming.
          const common = {
            modelId,
            userPrompt: prompt,
            history,
            systemPrompt,
            snapshot,
            images,
            fetchImpl,
            onToken: wantsStream ? emitToken : undefined,
            onTool: wantsStream ? emitTool : undefined,
            timeoutMs: timeoutFor(candidateProvider),
            abortSignal: clientAbort.signal,
          };
          if (candidateProvider === 'openrouter') {
            return await runOpenAiCompatibleWithTools({
              ...common,
              providerLabel: 'OpenRouter',
              endpoint: 'https://openrouter.ai/api/v1/chat/completions',
              apiKey: (effectiveEnv.OPENROUTER_API_KEY || '').trim(),
              extraHeaders: {
                'HTTP-Referer': 'https://yashwanth-hub.vercel.app',
                'X-Title': 'Yashwanth Hub Jarvis AI OS',
              },
              allowToolFallback: true,
            });
          }
          if (candidateProvider === 'openai') {
            return await runOpenAiCompatibleWithTools({
              ...common,
              providerLabel: 'OpenAI',
              endpoint: 'https://api.openai.com/v1/chat/completions',
              apiKey: (effectiveEnv.OPENAI_API_KEY || '').trim(),
            });
          }
          if (candidateProvider === 'huggingface') {
            return await runOpenAiCompatibleWithTools({
              ...common,
              providerLabel: 'Hugging Face',
              endpoint: 'https://router.huggingface.co/v1/chat/completions',
              apiKey: (effectiveEnv.HF_TOKEN || effectiveEnv.HUGGINGFACE_API_KEY || '').trim(),
              allowToolFallback: true,
            });
          }
          if (candidateProvider === 'ollama') {
            const ollamaUrl = (effectiveEnv.OLLAMA_BASE_URL || '').trim().replace(/\/$/, '');
            return await runOpenAiCompatibleWithTools({
              ...common,
              providerLabel: 'Ollama',
              endpoint: `${ollamaUrl}/v1/chat/completions`,
              apiKey: '',
              allowToolFallback: true,
            });
          }
          if (candidateProvider === 'freellmapi') {
            return await runOpenAiCompatibleWithTools({
              ...common,
              providerLabel: 'FreeLLMAPI',
              endpoint: `${getFreeLlmApiBaseUrl(effectiveEnv)}/chat/completions`,
              apiKey: (effectiveEnv.FREELLMAPI_API_KEY || '').trim(),
              allowToolFallback: true,
            });
          }
          return null;
        };

        try {
          // Retry only transient failures, and never once tokens have reached the user.
          const llmResult = await withProviderRetries(candidateProvider, () => runAttempt(), {
            maxAttempts: 2,
            deadlineMs,
            signal: clientAbort.signal,
            canRetry: () => !tokensEmitted,
          });

          if (candidateProvider === 'gemini' && llmResult?.resolvedModelId) {
            resolvedModelId = llmResult.resolvedModelId;
          }
          if (llmResult?.servedModel && candidateProvider === 'freellmapi') {
            resolvedModelId = `${resolvedModelId} → ${llmResult.servedModel}`;
          }

          if (llmResult) {
            serverCircuitBreaker.recordSuccess(candidateProvider);
            const providerName = AI_PROVIDER_REGISTRY[candidateProvider].name;
            const payload = {
              success: true,
              requestId,
              routeCategory: routePlan.category,
              routeRationale: routePlan.rationale,
              providerMode: 'server_llm',
              provider: candidateProvider,
              modelId: resolvedModelId,
              failoverNotice: lastError
                ? `${userFacingProviderMessage(lastError, AI_PROVIDER_REGISTRY[lastError.provider as CloudOrLocalProviderId]?.name || lastError.provider)} Answered by ${providerName} instead.`
                : undefined,
              text: llmResult.text,
              tokensInput: llmResult.tokensIn,
              tokensOutput: llmResult.tokensOut,
              latencyMs: Date.now() - startTime,
              tool_calls: llmResult.tool_calls,
              proposed_actions: llmResult.proposed_actions,
              citations: llmResult.citations,
              configuredProviders: activeConfigMap,
            };
            logAiRequest({
              requestId,
              category: routePlan.category,
              tried,
              used: candidateProvider,
              model: resolvedModelId,
              latencyMs: payload.latencyMs,
              tokensIn: payload.tokensInput,
              tokensOut: payload.tokensOutput,
              errorType: lastError?.type,
            });
            if (wantsStream) {
              if (!tokensEmitted) streamTextInChunks(res, payload.text);
              writeSseEvent(res, { type: 'done', ...payload });
              return res.end();
            }
            return res.status(200).json(payload);
          }
        } catch (rawErr: any) {
          const err = classifyThrown(rawErr, candidateProvider);
          if (err.type === 'ABORTED' || clientAbort.signal.aborted) break;
          serverCircuitBreaker.recordFailure(candidateProvider, err.message, err.permanent);
          lastError = new ProviderError(err.type, err.message, {
            provider: candidateProvider,
            status: err.status,
            retryAfterMs: err.retryAfterMs,
          });
          const pName = AI_PROVIDER_REGISTRY[candidateProvider]?.name || candidateProvider;
          failureReasons.push(`${pName}: ${userFacingProviderMessage(lastError, pName)}`);
          if (wantsStream && tokensEmitted) {
            // The partial answer from this provider is discarded on the client before the next one streams.
            writeSseEvent(res, {
              type: 'reset',
              reason: userFacingProviderMessage(lastError, AI_PROVIDER_REGISTRY[candidateProvider].name),
            });
          }
        }
      }

      if (clientAbort.signal.aborted) {
        logAiRequest({ requestId, category: routePlan.category, tried, used: null, latencyMs: Date.now() - startTime, errorType: 'ABORTED' });
        if (!res.writableEnded && typeof res.end === 'function') res.end();
        return;
      }

      const grounded = buildDeterministicGroundedResponse(prompt, snapshot, projectId);
      const noProviderNotice = privacyLocked
        ? 'Private / offline mode is on and no local model (Ollama) is reachable, so no cloud AI was used. This answer comes from your own workspace records.'
        : 'No AI provider is configured on the server (GEMINI_API_KEY, FREELLMAPI_API_KEY, OPENROUTER_API_KEY, OPENAI_API_KEY, ANTHROPIC_API_KEY or HF_TOKEN). This answer comes from your own workspace records.';
      const lastProviderName = lastError
        ? AI_PROVIDER_REGISTRY[lastError.provider as CloudOrLocalProviderId]?.name || lastError.provider
        : '';
      const payload = lastError
        ? {
            success: true,
            requestId,
            providerMode: 'grounded_fallback_after_error',
            providerError: `${userFacingProviderMessage(lastError, lastProviderName)} (${lastError.type})`,
            providerErrorType: lastError.type,
            providerNotice: `AI fallback active (tried: ${tried.join(' → ')}). ${failureReasons.join(' | ')} Showing your local workspace brief.`,
            provider: 'local_heuristic',
            modelId: 'grounded-chief-of-staff-v2',
            ...grounded,
            tokensInput: 0,
            tokensOutput: 0,
            latencyMs: Date.now() - startTime,
            configuredProviders: activeConfigMap,
          }
        : {
            success: true,
            requestId,
            providerMode: 'grounded_deterministic',
            providerNotice: noProviderNotice,
            provider: 'local_heuristic',
            modelId: 'grounded-chief-of-staff-v2',
            ...grounded,
            tokensInput: 0,
            tokensOutput: 0,
            latencyMs: Date.now() - startTime,
            configuredProviders: activeConfigMap,
          };
      logAiRequest({
        requestId,
        category: routePlan.category,
        tried,
        used: 'local_heuristic',
        latencyMs: payload.latencyMs,
        errorType: lastError?.type || (executionChain.length === 0 ? 'NOT_CONFIGURED' : undefined),
      });
      if (wantsStream) {
        streamTextInChunks(res, payload.text);
        writeSseEvent(res, { type: 'done', ...payload });
        return res.end();
      }
      return res.status(200).json(payload);
    } catch (err: any) {
      console.error(JSON.stringify({ route: 'ai.chat', requestId, event: 'unhandled_error', message: String(err?.message || err).slice(0, 300) }));
      if (streamStarted || res.headersSent) {
        // Headers are already sent as an event stream: report the failure inside the stream.
        writeSseEvent(res, { type: 'error', message: 'The AI request failed on the server.', requestId });
        if (!res.writableEnded && typeof res.end === 'function') res.end();
        return;
      }
      return res.status(500).json({
        error: 'AI Chief of Staff Error',
        message: err?.message || 'Failed to process AI request.',
        requestId,
      });
    }
  };
}

/** One structured line per AI request: routing and cost data only, never prompt text or keys. */
function logAiRequest(entry: {
  requestId: string;
  category: string;
  tried: string[];
  used: string | null;
  model?: string;
  latencyMs: number;
  tokensIn?: number;
  tokensOut?: number;
  errorType?: string;
}) {
  if (process.env.NODE_ENV === 'test' || process.env.AI_LOG_SILENT === '1') return;
  console.info(JSON.stringify({ route: 'ai.chat', ...entry }));
}

export default createAiChatHandler();

