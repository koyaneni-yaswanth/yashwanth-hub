import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Film, Play, CheckCircle2, AlertTriangle, RefreshCw, X, UploadCloud } from 'lucide-react';
import { CINEMATIC_PROMPT_LIBRARY, NATURE_PROMPT_LIBRARY } from '../../services/media/cinematicPromptLibrary';
import {
  fetchHiggsfieldStatus,
  fetchMediaJobs,
  submitMediaGeneration,
  type ClientMediaJob,
  type HiggsfieldStatusSnapshot,
} from '../../services/media/mediaJobService';
import {
  listPublishedAssets,
  publishCinematicAsset,
  unpublishCinematicAsset,
  type PublishedCinematicAsset,
} from '../../services/media/mediaAssetService';

interface CinematicStudioPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onPublishedChange?: () => void;
}

export const CinematicStudioPanel: React.FC<CinematicStudioPanelProps> = ({
  isOpen,
  onClose,
  onPublishedChange,
}) => {
  const [category, setCategory] = useState<'engineering' | 'nature'>('engineering');
  const activeLibrary = category === 'nature' ? NATURE_PROMPT_LIBRARY : CINEMATIC_PROMPT_LIBRARY;
  const [selectedIdx, setSelectedIdx] = useState(0);
  const spec = activeLibrary[selectedIdx] || activeLibrary[0];

  const [prompt, setPrompt] = useState(spec.prompt);
  const [duration, setDuration] = useState<number>(spec.duration);
  const [resolution, setResolution] = useState<'1080p' | '720p'>(spec.resolution);
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16' | '1:1'>(spec.aspect_ratio);
  const [generateAudio, setGenerateAudio] = useState(spec.generate_audio);
  const [approved, setApproved] = useState(false);

  const [hfStatus, setHfStatus] = useState<HiggsfieldStatusSnapshot | null>(null);
  const [jobs, setJobs] = useState<ClientMediaJob[]>([]);
  const [published, setPublished] = useState<Record<string, PublishedCinematicAsset>>({});
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const refresh = async () => {
    const [st, jb] = await Promise.all([
      fetchHiggsfieldStatus().catch(() => null),
      fetchMediaJobs().catch(() => []),
    ]);
    if (st) setHfStatus(st);
    setJobs(jb);
    setPublished(listPublishedAssets());
  };

  useEffect(() => {
    if (!isOpen) return;
    void refresh();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen]);

  const selectChapter = (idx: number, nextCat: 'engineering' | 'nature' = category) => {
    const lib = nextCat === 'nature' ? NATURE_PROMPT_LIBRARY : CINEMATIC_PROMPT_LIBRARY;
    const next = lib[idx] || lib[0];
    setSelectedIdx(idx);
    setPrompt(next.prompt);
    setDuration(next.duration);
    setResolution(next.resolution);
    setAspectRatio(next.aspect_ratio);
    setGenerateAudio(next.generate_audio);
    setApproved(false);
    setFeedback(null);
  };

  if (!isOpen) return null;

  const costPerSec = hfStatus?.costPerSecondUsd ?? 0.08;
  const estimatedUsd = (duration * costPerSec).toFixed(2);

  const handleGenerate = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await submitMediaGeneration({
        chapterId: spec.chapterId,
        prompt,
        duration,
        resolution,
        aspect_ratio: aspectRatio,
        generate_audio: generateAudio,
        approved,
      });
      if (res.data?.error) {
        setFeedback(res.data.error);
      } else if (res.data?.requiresApproval) {
        setFeedback('Draft created (AWAITING_APPROVAL). Check the cost confirmation box to run MAGI-2.');
      } else if (res.data?.job?.status === 'COMPLETED') {
        setFeedback(`Generation completed: ${res.data.job.id}`);
      }
      await refresh();
    } catch (err: any) {
      setFeedback(err?.message || 'Failed to submit MAGI-2 job.');
    } finally {
      setBusy(false);
    }
  };

  const dialog = (
    <div
      className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCloseRef.current();
      }}
    >
    <div
      role="dialog"
      aria-modal="true"
      data-testid="cinematic-studio-dialog"
      aria-label="Cinematic Studio — Higgsfield MAGI-2"
      className="w-full max-w-5xl max-h-[88vh] rounded-2xl border border-[#e2a45b]/35 bg-[#0e131b] shadow-2xl flex flex-col overflow-hidden text-[#f5f3ec]"
    >
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <Film className="w-4 h-4 text-[#e2a45b]" />
          <h2 className="font-display text-base font-bold">Cinematic Studio · Higgsfield MAGI-2</h2>
          <span
            className={`font-mono-tabular text-[10px] px-2 py-0.5 rounded-full border ${
              hfStatus?.configured
                ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300'
                : 'border-amber-400/35 bg-amber-500/15 text-amber-300'
            }`}
          >
            {hfStatus ? hfStatus.status : 'CHECKING'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void refresh()}
            className="p-1.5 rounded-lg border border-white/10 text-[#b5c0cc] hover:bg-white/10 cursor-pointer"
            aria-label="Refresh status"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg border border-white/10 text-[#b5c0cc] hover:bg-white/10 cursor-pointer"
            aria-label="Close Cinematic Studio"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto universe-scroll p-5 grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left: Curated Engineering & Nature Scene Selector */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 pb-1">
            <button
              type="button"
              onClick={() => {
                setCategory('engineering');
                selectChapter(0, 'engineering');
              }}
              className={`flex-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer border ${
                category === 'engineering'
                  ? 'border-[#e2a45b]/50 bg-[#e2a45b]/20 text-[#fae4be]'
                  : 'border-white/10 bg-[#141a22] text-[#96a4b3]'
              }`}
            >
              Engineering (7)
            </button>
            <button
              type="button"
              onClick={() => {
                setCategory('nature');
                selectChapter(0, 'nature');
              }}
              className={`flex-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer border ${
                category === 'nature'
                  ? 'border-[#6dd492]/50 bg-[#6dd492]/20 text-[#bdf5d0]'
                  : 'border-white/10 bg-[#141a22] text-[#96a4b3]'
              }`}
            >
              Nature (5)
            </button>
          </div>
          {activeLibrary.map((item, idx) => {
            const isPublished = Boolean(published[item.chapterId]);
            return (
              <button
                key={item.chapterId}
                type="button"
                onClick={() => selectChapter(idx)}
                className={`w-full text-left rounded-xl border px-3 py-2.5 text-xs transition-colors cursor-pointer ${
                  selectedIdx === idx
                    ? 'border-[#e2a45b]/50 bg-[#e2a45b]/15 text-[#fae4be]'
                    : 'border-white/10 bg-[#141a22] text-[#b5c0cc] hover:bg-white/5'
                }`}
              >
                <div className="flex items-center justify-between gap-2 font-semibold">
                  <span>{item.title}</span>
                  {isPublished && <CheckCircle2 className="w-3.5 h-3.5 text-[#6dd492] shrink-0" />}
                </div>
                <div className="font-mono-tabular text-[10px] text-[#96a4b3] mt-0.5">
                  {item.filename} · {item.duration}s · {item.aspect_ratio}
                </div>
              </button>
            );
          })}
        </div>

        {/* Center/Right: Prompt Editor, Cost Estimate & Job Queue */}
        <div className="lg:col-span-2 space-y-4">
          {!hfStatus?.configured && (
            <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 text-xs text-amber-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                <strong>HF_CREDENTIALS</strong> is not set on the server. Add <code>HF_CREDENTIALS</code> in Vercel Environment Variables to enable live <code>sand/magi-2/text-to-video</code> generation.
              </span>
            </div>
          )}

          {feedback && (
            <div className="rounded-xl border border-[#5ce3e8]/30 bg-[#5ce3e8]/10 px-3 py-2 text-xs text-[#bdf7fa]">
              {feedback}
            </div>
          )}

          <div className="rounded-xl border border-white/10 bg-[#141a22] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono-tabular text-[11px] uppercase tracking-[0.15em] text-[#5ce3e8]">
                MAGI-2 Prompt Editor ({spec.filename})
              </span>
              <span className="font-mono-tabular text-xs text-[#e2a45b]">Est. ${estimatedUsd} USD</span>
            </div>

            <textarea
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#0d1014] p-3 text-xs text-[#f5f3ec] focus:outline-none focus:border-[#e2a45b]"
            />

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <select
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                aria-label="Duration"
                className="rounded-lg border border-white/10 bg-[#0d1014] px-2.5 py-1.5"
              >
                <option value={5}>5 sec ($0.40)</option>
                <option value={10}>10 sec ($0.80)</option>
                <option value={15}>15 sec ($1.20)</option>
                <option value={30}>30 sec ($2.40)</option>
              </select>
              <select
                value={resolution}
                onChange={(e) => setResolution(e.target.value as '1080p' | '720p')}
                aria-label="Resolution"
                className="rounded-lg border border-white/10 bg-[#0d1014] px-2.5 py-1.5"
              >
                <option value="1080p">1080p</option>
                <option value="720p">720p</option>
              </select>
              <select
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value as '16:9' | '9:16' | '1:1')}
                aria-label="Aspect Ratio"
                className="rounded-lg border border-white/10 bg-[#0d1014] px-2.5 py-1.5"
              >
                <option value="16:9">16:9</option>
                <option value="9:16">9:16</option>
                <option value="1:1">1:1</option>
              </select>
              <label className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#0d1014] px-2.5 py-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={generateAudio}
                  onChange={(e) => setGenerateAudio(e.target.checked)}
                  className="accent-[#e2a45b]"
                />
                <span>Audio</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-[#b5c0cc] cursor-pointer">
                <input
                  type="checkbox"
                  checked={approved}
                  onChange={(e) => setApproved(e.target.checked)}
                  className="accent-[#e2a45b]"
                />
                <span>Approve paid generation (${estimatedUsd})</span>
              </label>
              <button
                type="button"
                disabled={busy}
                onClick={handleGenerate}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#e2a45b] px-4 py-2 text-xs font-semibold text-[#12161c] hover:bg-[#eeb771] disabled:opacity-50 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{busy ? 'Submitting...' : approved ? 'Generate with MAGI-2' : 'Save Draft'}</span>
              </button>
            </div>
          </div>

          {/* Generation History & Publish Controls */}
          <div className="rounded-xl border border-white/10 bg-[#141a22] p-4 space-y-2.5">
            <div className="font-mono-tabular text-[11px] uppercase tracking-[0.15em] text-[#96a4b3]">
              Generation Jobs ({jobs.length})
            </div>
            {jobs.length === 0 ? (
              <p className="text-xs text-[#96a4b3]">
                No server generation jobs recorded yet. Save a draft or approve a MAGI-2 job above.
              </p>
            ) : (
              <div className="space-y-2">
                {jobs.map((job) => (
                  <div
                    key={job.id}
                    className="rounded-lg border border-white/10 bg-[#0d1014] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="font-mono-tabular text-[#e2a45b]">{job.chapterId}</span>
                      <span className="mx-2 text-[#96a4b3]">·</span>
                      <span className="font-mono-tabular">{job.status}</span>
                      {job.error && <div className="text-rose-300 text-[11px] mt-0.5">{job.error}</div>}
                    </div>
                    {job.assetUrl && (
                      <div className="flex items-center gap-2">
                        <a
                          href={job.assetUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#5ce3e8] hover:underline"
                        >
                          Preview
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            publishCinematicAsset({
                              chapterId: job.chapterId,
                              url: job.assetUrl!,
                              modelId: job.modelId,
                              publishedAt: new Date().toISOString(),
                            });
                            setPublished(listPublishedAssets());
                            onPublishedChange?.();
                          }}
                          className="inline-flex items-center gap-1 rounded bg-[#6dd492]/20 px-2 py-1 text-[11px] text-[#6dd492] cursor-pointer"
                        >
                          <UploadCloud className="w-3 h-3" />
                          Publish
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
            {published[spec.chapterId] && (
              <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs">
                <span className="text-[#6dd492]">Published asset active for {spec.chapterId}</span>
                <button
                  type="button"
                  onClick={() => {
                    unpublishCinematicAsset(spec.chapterId);
                    setPublished(listPublishedAssets());
                    onPublishedChange?.();
                  }}
                  className="text-rose-300 hover:underline cursor-pointer"
                >
                  Unpublish
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(dialog, document.body) : dialog;
};
