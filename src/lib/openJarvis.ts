/**
 * OpenJarvis (https://github.com/open-jarvis/OpenJarvis) integration primitives:
 * - 8 built-in OpenJarvis agent presets (On-demand, Scheduled, Continuous)
 * - agentskills.io-compatible Skills catalog
 * - Local-first OpenJarvis API server bridge (http://127.0.0.1:8000)
 */

export type OpenJarvisAgentId =
  | 'orchestrator'
  | 'native_react'
  | 'deep_research'
  | 'native_openhands'
  | 'morning_digest'
  | 'monitor_operative'
  | 'operative'
  | 'simple';

export interface OpenJarvisAgentPreset {
  id: OpenJarvisAgentId;
  label: string;
  executionMode: 'On-demand' | 'Scheduled' | 'Continuous';
  description: string;
  protocol: string;
}

export const OPENJARVIS_AGENTS: OpenJarvisAgentPreset[] = [
  {
    id: 'orchestrator',
    label: 'orchestrator',
    executionMode: 'On-demand',
    description: 'Multi-turn reasoning with automatic tool selection',
    protocol:
      'OPENJARVIS ORCHESTRATOR: Select the right workspace tools automatically, synthesize across projects, and return a concrete action plan.',
  },
  {
    id: 'native_react',
    label: 'native_react',
    executionMode: 'On-demand',
    description: 'ReAct (Thought -> Action -> Observation) loop',
    protocol:
      'OPENJARVIS REACT LOOP: Reason step-by-step (Thought -> Action/Tool -> Observation) before giving your final verified answer.',
  },
  {
    id: 'deep_research',
    label: 'deep_research',
    executionMode: 'On-demand',
    description: 'Multi-hop research with citations across docs & workspace',
    protocol:
      'OPENJARVIS DEEP RESEARCH: Break the query into sub-questions, cite exact project/note/paper evidence, and distinguish verified findings from hypotheses.',
  },
  {
    id: 'native_openhands',
    label: 'native_openhands',
    executionMode: 'On-demand',
    description: 'CodeAct — code generation, debugging, and patch synthesis',
    protocol:
      'OPENJARVIS CODEACT: Provide exact, runnable code, commands, and minimal diffs with edge-case checks.',
  },
  {
    id: 'morning_digest',
    label: 'morning_digest',
    executionMode: 'Scheduled',
    description: 'Daily briefing from tasks, calendar, and active projects',
    protocol:
      'OPENJARVIS MORNING DIGEST: Summarize today’s top objective, overdue items, upcoming schedule, and one suggested 90-minute focus block.',
  },
  {
    id: 'monitor_operative',
    label: 'monitor_operative',
    executionMode: 'Continuous',
    description: 'Long-horizon monitoring with memory & drift detection',
    protocol:
      'OPENJARVIS MONITOR OPERATIVE: Surface stalled tasks, overdue gates (such as PAWAN SHAKTI TRL 5), and early blockers.',
  },
  {
    id: 'operative',
    label: 'operative',
    executionMode: 'Continuous',
    description: 'Persistent autonomous agent with state management',
    protocol:
      'OPENJARVIS OPERATIVE: Propose concrete next actions via approval cards so state changes remain human-approved.',
  },
  {
    id: 'simple',
    label: 'simple',
    executionMode: 'On-demand',
    description: 'Single-turn lightweight chat, no tools',
    protocol: 'OPENJARVIS SIMPLE: Reply concisely and directly in plain conversational style.',
  },
];

export interface OpenJarvisSkill {
  id: string;
  name: string;
  source: string;
  description: string;
  instruction: string;
}

export const OPENJARVIS_SKILLS: OpenJarvisSkill[] = [
  {
    id: 'code-explainer',
    name: 'code-explainer',
    source: 'agentskills.io',
    description: 'Step-by-step code & architecture breakdown',
    instruction: 'SKILL [code-explainer]: Explain execution flow, invariants, and failure modes clearly with concise examples.',
  },
  {
    id: 'arxiv-research',
    name: 'arxiv-research',
    source: 'hermes:arxiv',
    description: 'Paper synthesis, claims vs. baselines, and citations',
    instruction: 'SKILL [arxiv-research]: Separate empirical results from claims, note sample/test conditions, and list open questions.',
  },
  {
    id: 'trl5-engineering',
    name: 'trl5-engineering',
    source: 'yashwanth:pawan-shakti',
    description: 'TRL 4->5 test bench, P-v curve >=1 Hz, planetary drivetrain',
    instruction: 'SKILL [trl5-engineering]: Ground PAWAN SHAKTI guidance in TRL 4->5 closed-loop validation, >=1 Hz P-v telemetry, and BOM/patent reality.',
  },
  {
    id: 'ros2-diagnostics',
    name: 'ros2-diagnostics',
    source: 'yashwanth:robotics',
    description: 'ROS 2 Humble, PiPER 6-DOF, OAK-D VIO, AWR2944 mmWave',
    instruction: 'SKILL [ros2-diagnostics]: Diagnose TF frames, topic rates, sensor calibration, and launch/QoS mismatches systematically.',
  },
  {
    id: 'decision-audit',
    name: 'decision-audit',
    source: 'yashwanth:chief',
    description: 'Assumptions, counterarguments, and cheapest test',
    instruction: 'SKILL [decision-audit]: List stated vs. hidden assumptions, strongest counterargument, and the cheapest real-world test.',
  },
];

const OPENJARVIS_URL_KEY = 'yash_openjarvis_url';
const DEFAULT_OPENJARVIS_URL = 'http://127.0.0.1:8000';

export function getOpenJarvisUrl(): string {
  if (typeof window === 'undefined') return DEFAULT_OPENJARVIS_URL;
  return (localStorage.getItem(OPENJARVIS_URL_KEY) || DEFAULT_OPENJARVIS_URL).trim().replace(/\/$/, '');
}

export function setOpenJarvisUrl(url: string): void {
  if (typeof window === 'undefined') return;
  const clean = url.trim().replace(/\/$/, '');
  if (!clean) localStorage.removeItem(OPENJARVIS_URL_KEY);
  else localStorage.setItem(OPENJARVIS_URL_KEY, clean);
}

export function isLoopbackClient(): boolean {
  if (typeof window === 'undefined') return false;
  return /^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname);
}

export async function probeOpenJarvisLocal(timeoutMs = 1500): Promise<{
  reachable: boolean;
  url: string;
  models: string[];
  latencyMs: number | null;
}> {
  const url = getOpenJarvisUrl();
  if (!isLoopbackClient()) {
    return { reachable: false, url, models: [], latencyMs: null };
  }
  const t0 = performance.now();
  try {
    const res = await fetch(`${url}/v1/models`, { signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) return { reachable: false, url, models: [], latencyMs: null };
    const data = await res.json().catch(() => ({}));
    const models = Array.isArray(data?.data) ? data.data.map((m: any) => String(m.id || m.name || '')).filter(Boolean) : [];
    return { reachable: true, url, models, latencyMs: Math.round(performance.now() - t0) };
  } catch {
    return { reachable: false, url, models: [], latencyMs: null };
  }
}

export async function callOpenJarvisLocal(params: {
  prompt: string;
  systemPrompt?: string;
  history?: Array<{ role: string; content: string }>;
  model?: string;
  signal?: AbortSignal;
}): Promise<{ text: string; modelId: string; tokensInput: number; tokensOutput: number; latencyMs: number } | null> {
  if (!isLoopbackClient()) return null;
  const url = getOpenJarvisUrl();
  const t0 = performance.now();
  try {
    const messages = [
      ...(params.systemPrompt ? [{ role: 'system', content: params.systemPrompt }] : []),
      ...(params.history || []).slice(-6).map((m) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: m.content,
      })),
      { role: 'user', content: params.prompt },
    ];
    const res = await fetch(`${url}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: params.model || 'openjarvis-local',
        messages,
        stream: false,
      }),
      signal: params.signal || AbortSignal.timeout(15000),
    });
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    const text = data?.choices?.[0]?.message?.content?.trim();
    if (!text) return null;
    return {
      text,
      modelId: String(data?.model || params.model || 'openjarvis-local'),
      tokensInput: Number(data?.usage?.prompt_tokens || 0),
      tokensOutput: Number(data?.usage?.completion_tokens || 0),
      latencyMs: Math.round(performance.now() - t0),
    };
  } catch {
    return null;
  }
}
