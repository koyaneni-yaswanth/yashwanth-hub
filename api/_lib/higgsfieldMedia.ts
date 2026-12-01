/**
 * Server-side Higgsfield MAGI-2 Media Generation & Job Lifecycle Service.
 * Uses `@higgsfield/client/v2` with `process.env.HF_CREDENTIALS`.
 * Never exposes credentials to the browser or logs.
 */
import crypto from 'node:crypto';
import { config, higgsfield } from '@higgsfield/client/v2';

export const MAGI2_MODEL_ID = 'sand/magi-2/text-to-video' as const;

export type MediaJobStatus =
  | 'DRAFT'
  | 'AWAITING_APPROVAL'
  | 'QUEUED'
  | 'GENERATING'
  | 'COMPLETED'
  | 'ASSET_SAVED'
  | 'PUBLISHED'
  | 'FAILED'
  | 'CANCELLED'
  | 'TIMED_OUT';

export interface MediaGenerateInput {
  chapterId: string;
  prompt: string;
  duration: number;
  resolution: '720p' | '1080p';
  aspect_ratio: '16:9' | '9:16' | '1:1';
  generate_audio?: boolean;
  approved?: boolean;
}

export interface MediaJobRecord {
  id: string;
  chapterId: string;
  modelId: string;
  prompt: string;
  duration: number;
  resolution: '720p' | '1080p';
  aspect_ratio: '16:9' | '9:16' | '1:1';
  generate_audio: boolean;
  estimatedCostUsd: number;
  status: MediaJobStatus;
  dedupeKey: string;
  createdAt: string;
  completedAt?: string;
  assetUrl?: string;
  error?: string;
}

const jobStore = new Map<string, MediaJobRecord>();
const dedupeIndex = new Map<string, string>();

export function getCostPerSecondUsd(env: Record<string, string | undefined> = process.env): number {
  const parsed = Number(env.HIGGSFIELD_COST_PER_SEC);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0.08;
}

export function getMaxJobBudgetUsd(env: Record<string, string | undefined> = process.env): number {
  const parsed = Number(env.HIGGSFIELD_MAX_JOB_USD);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 5.0;
}

export function estimateMagi2CostUsd(
  duration: number,
  env: Record<string, string | undefined> = process.env
): number {
  return Number((Math.max(1, duration) * getCostPerSecondUsd(env)).toFixed(2));
}

export function getHiggsfieldStatus(env: Record<string, string | undefined> = process.env) {
  const configured = Boolean((env.HF_CREDENTIALS || '').trim());
  return {
    provider: 'higgsfield',
    model: MAGI2_MODEL_ID,
    configured,
    status: configured ? ('CONFIGURED' as const) : ('NOT CONFIGURED' as const),
    costPerSecondUsd: getCostPerSecondUsd(env),
    maxJobBudgetUsd: getMaxJobBudgetUsd(env),
    note: configured
      ? 'HF_CREDENTIALS present on server. Ready for approved MAGI-2 jobs.'
      : 'HF_CREDENTIALS not configured in Vercel environment variables.',
  };
}

export function validateMediaGenerateInput(
  raw: Partial<MediaGenerateInput>,
  env: Record<string, string | undefined> = process.env
): { ok: true; value: MediaGenerateInput; estimatedCostUsd: number } | { ok: false; error: string } {
  const prompt = String(raw.prompt || '').trim();
  if (prompt.length < 10 || prompt.length > 2000) {
    return { ok: false, error: 'Prompt must be between 10 and 2000 characters.' };
  }
  const duration = Number(raw.duration || 5);
  if (![5, 10, 15, 30].includes(duration)) {
    return { ok: false, error: 'Duration must be 5, 10, 15, or 30 seconds.' };
  }
  const resolution = raw.resolution === '720p' ? '720p' : raw.resolution === '1080p' ? '1080p' : null;
  if (!resolution) {
    return { ok: false, error: 'Resolution must be 720p or 1080p.' };
  }
  const aspect_ratio =
    raw.aspect_ratio === '16:9' || raw.aspect_ratio === '9:16' || raw.aspect_ratio === '1:1'
      ? raw.aspect_ratio
      : null;
  if (!aspect_ratio) {
    return { ok: false, error: 'Aspect ratio must be 16:9, 9:16, or 1:1.' };
  }
  const estimatedCostUsd = estimateMagi2CostUsd(duration, env);
  const maxBudget = getMaxJobBudgetUsd(env);
  if (estimatedCostUsd > maxBudget) {
    return {
      ok: false,
      error: `Estimated cost $${estimatedCostUsd.toFixed(2)} exceeds budget cap $${maxBudget.toFixed(2)}.`,
    };
  }
  return {
    ok: true,
    value: {
      chapterId: String(raw.chapterId || 'hero'),
      prompt,
      duration,
      resolution,
      aspect_ratio,
      generate_audio: Boolean(raw.generate_audio),
      approved: Boolean(raw.approved),
    },
    estimatedCostUsd,
  };
}

export function computeMediaDedupeKey(input: MediaGenerateInput): string {
  return crypto
    .createHash('sha256')
    .update(`${input.chapterId}|${input.prompt}|${input.duration}|${input.resolution}|${input.aspect_ratio}`)
    .digest('hex')
    .slice(0, 16);
}

export function listMediaJobs(): MediaJobRecord[] {
  return Array.from(jobStore.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function submitMagi2Generation(
  raw: Partial<MediaGenerateInput>,
  env: Record<string, string | undefined> = process.env
): Promise<{ status: number; body: Record<string, unknown> }> {
  const checked = validateMediaGenerateInput(raw, env);
  if (!checked.ok) {
    return { status: 400, body: { success: false, error: checked.error } };
  }

  const { value, estimatedCostUsd } = checked;
  const dedupeKey = computeMediaDedupeKey(value);
  const existingId = dedupeIndex.get(dedupeKey);
  if (existingId && jobStore.has(existingId)) {
    const existing = jobStore.get(existingId)!;
    if (existing.status === 'QUEUED' || existing.status === 'GENERATING' || existing.status === 'COMPLETED') {
      return {
        status: 200,
        body: { success: true, deduplicated: true, job: existing },
      };
    }
  }

  const jobId = `magi2_${Date.now()}_${dedupeKey.slice(0, 6)}`;
  const now = new Date().toISOString();

  if (!value.approved) {
    const draftJob: MediaJobRecord = {
      id: jobId,
      chapterId: value.chapterId,
      modelId: MAGI2_MODEL_ID,
      prompt: value.prompt,
      duration: value.duration,
      resolution: value.resolution,
      aspect_ratio: value.aspect_ratio,
      generate_audio: Boolean(value.generate_audio),
      estimatedCostUsd,
      status: 'AWAITING_APPROVAL',
      dedupeKey,
      createdAt: now,
    };
    jobStore.set(jobId, draftJob);
    return {
      status: 202,
      body: {
        success: true,
        requiresApproval: true,
        job: draftJob,
      },
    };
  }

  const credentials = (env.HF_CREDENTIALS || '').trim();
  if (!credentials) {
    return {
      status: 503,
      body: {
        success: false,
        error: 'HF_CREDENTIALS is not configured on the server. Add HF_CREDENTIALS in Vercel Environment Variables.',
        estimatedCostUsd,
      },
    };
  }

  const runningJob: MediaJobRecord = {
    id: jobId,
    chapterId: value.chapterId,
    modelId: MAGI2_MODEL_ID,
    prompt: value.prompt,
    duration: value.duration,
    resolution: value.resolution,
    aspect_ratio: value.aspect_ratio,
    generate_audio: Boolean(value.generate_audio),
    estimatedCostUsd,
    status: 'GENERATING',
    dedupeKey,
    createdAt: now,
  };
  jobStore.set(jobId, runningJob);
  dedupeIndex.set(dedupeKey, jobId);

  try {
    config({ credentials });
    const result: any = await higgsfield.subscribe(MAGI2_MODEL_ID, {
      input: {
        prompt: value.prompt,
        duration: value.duration,
        resolution: value.resolution,
        aspect_ratio: value.aspect_ratio,
        generate_audio: Boolean(value.generate_audio),
      },
      withPolling: true,
    });

    const videoUrl =
      result?.video?.url ||
      result?.output?.video?.url ||
      result?.data?.video?.url ||
      (typeof result?.url === 'string' ? result.url : undefined);

    runningJob.status = videoUrl ? 'COMPLETED' : 'FAILED';
    runningJob.completedAt = new Date().toISOString();
    runningJob.assetUrl = videoUrl;
    if (!videoUrl) runningJob.error = 'Higgsfield response did not include a video URL.';

    return {
      status: videoUrl ? 200 : 502,
      body: { success: Boolean(videoUrl), job: runningJob },
    };
  } catch (err: any) {
    const msg = String(err?.message || 'MAGI-2 generation failed').slice(0, 220);
    runningJob.status = msg.toLowerCase().includes('timeout') ? 'TIMED_OUT' : 'FAILED';
    runningJob.completedAt = new Date().toISOString();
    runningJob.error = msg;
    return {
      status: 502,
      body: { success: false, error: msg, job: runningJob },
    };
  }
}
