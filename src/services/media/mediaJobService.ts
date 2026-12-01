export interface ClientMediaJob {
  id: string;
  chapterId: string;
  modelId: string;
  prompt: string;
  duration: number;
  resolution: '720p' | '1080p';
  aspect_ratio: '16:9' | '9:16' | '1:1';
  generate_audio: boolean;
  estimatedCostUsd: number;
  status: string;
  createdAt: string;
  completedAt?: string;
  assetUrl?: string;
  error?: string;
}

export interface HiggsfieldStatusSnapshot {
  provider: 'higgsfield';
  model: string;
  configured: boolean;
  status: 'CONFIGURED' | 'NOT CONFIGURED';
  costPerSecondUsd: number;
  maxJobBudgetUsd: number;
  note: string;
}

export async function fetchHiggsfieldStatus(): Promise<HiggsfieldStatusSnapshot> {
  const res = await fetch('/api/media/assets?action=media_status');
  if (!res.ok) throw new Error(`Status check failed (${res.status})`);
  return res.json();
}

export async function fetchMediaJobs(): Promise<ClientMediaJob[]> {
  const res = await fetch('/api/media/jobs?action=media_jobs');
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data?.jobs) ? data.jobs : [];
}

export async function submitMediaGeneration(payload: {
  chapterId: string;
  prompt: string;
  duration: number;
  resolution: '720p' | '1080p';
  aspect_ratio: '16:9' | '9:16' | '1:1';
  generate_audio: boolean;
  approved: boolean;
}): Promise<{ status: number; data: Record<string, any> }> {
  const res = await fetch('/api/media/generate?action=media_generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}
