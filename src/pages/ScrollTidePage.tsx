import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  BookOpen,
  Box,
  ChevronRight,
  Compass,
  Cpu,
  Film,
  Layers,
  SlidersHorizontal,
  Sparkles,
  Wind,
  X,
} from 'lucide-react';
import type { NavigationTab } from '../types';
import { isWebGLAvailable } from '../lib/webglContext';
import { CinematicMediaBackdrop } from '../components/common/CinematicMediaBackdrop';
import { CinematicStudioPanel } from '../components/media/CinematicStudioPanel';
import { listPublishedAssets } from '../services/media/mediaAssetService';
import { AIGateway } from '../services/ai/aiGateway';
import { SupabaseAuthService } from '../services/auth/supabaseAuthService';
import {
  DEFAULT_SCROLLTIDE_PARAMS,
  SCROLLTIDE_CHAPTERS,
  ScrollTideController,
  type ScrollTideChapterId,
  type ScrollTideChapterSpec,
  type ScrollTideParams,
} from '../scene/ScrollTideController';

interface ScrollTidePageProps {
  onNavigate: (tab: NavigationTab) => void;
}

const CHAPTER_ICONS: Record<ScrollTideChapterId, React.ReactNode> = {
  hero: <Sparkles className="w-3.5 h-3.5" />,
  engineering: <Cpu className="w-3.5 h-3.5" />,
  energy: <Wind className="w-3.5 h-3.5" />,
  ai: <Box className="w-3.5 h-3.5" />,
  research: <BookOpen className="w-3.5 h-3.5" />,
  projects: <Layers className="w-3.5 h-3.5" />,
  command: <Compass className="w-3.5 h-3.5" />,
};

const CHAPTER_NATURE_BACKDROPS: Record<ScrollTideChapterId, string> = {
  hero: '/media/nature/mountain-sunrise-1376.webp',
  engineering: '/media/nature/wind-valley-1376.webp',
  energy: '/media/nature/wind-valley-1376.webp',
  ai: '/media/nature/ocean-horizon-1376.webp',
  research: '/media/nature/forest-mist-1376.webp',
  projects: '/media/nature/mountain-sunrise-1376.webp',
  command: '/media/nature/ocean-horizon-1376.webp',
};

export const ScrollTidePage: React.FC<ScrollTidePageProps> = ({ onNavigate }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<ScrollTideController | null>(null);
  const sectionRefs = useRef<Array<HTMLElement | null>>([]);

  const webglSupported = useMemo(() => isWebGLAvailable(), []);
  const prefersReducedMotion = useMemo(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    []
  );

  const [mode2D, setMode2D] = useState<boolean>(() => !webglSupported);
  const [webglLost, setWebglLost] = useState(false);
  const [scrollPct, setScrollPct] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [drawerChapter, setDrawerChapter] = useState<ScrollTideChapterSpec | null>(null);
  const [studioOpen, setStudioOpen] = useState(false);
  const [publishedAssets, setPublishedAssets] = useState(() => listPublishedAssets());
  const [aiBrief, setAiBrief] = useState<string | null>(null);
  const [aiBriefLoading, setAiBriefLoading] = useState(false);

  useEffect(() => {
    setAiBrief(null);
    setAiBriefLoading(false);
  }, [drawerChapter?.id]);

  const handleGenerateAiBrief = useCallback(async (chapter: ScrollTideChapterSpec) => {
    setAiBriefLoading(true);
    setAiBrief(null);
    try {
      const token = await SupabaseAuthService.getAccessToken();
      if (!token) {
        const specsLine = chapter.details.specs.slice(0, 2).join(' • ');
        setAiBrief(`${chapter.title}: ${chapter.details.overview}\n\nKey highlights: ${specsLine}.`);
        return;
      }
      const res = await AIGateway.executePrompt(
        `Give a concise 3-sentence Google AI Studio engineering & nature storytelling brief for chapter "${chapter.title}" (${chapter.eyebrow}): ${chapter.details.overview}`,
        { provider: 'gemini', mode: 'engineering' }
      );
      setAiBrief(res.text || `${chapter.title}: ${chapter.details.overview}`);
    } catch {
      setAiBrief(`${chapter.title}: ${chapter.details.overview}`);
    } finally {
      setAiBriefLoading(false);
    }
  }, []);
  const [params, setParams] = useState<ScrollTideParams>(() => ({
    ...DEFAULT_SCROLLTIDE_PARAMS,
    autoDrift: !prefersReducedMotion,
  }));

  const is3DActive = !mode2D && webglSupported && !webglLost;

  // Mount & clean up Three.js ScrollTideController
  useEffect(() => {
    if (!is3DActive || !canvasRef.current) return;

    const ctrl = new ScrollTideController(canvasRef.current, () => {
      setWebglLost(true);
      setMode2D(true);
    });
    ctrl.init();
    ctrl.setParams(params);
    controllerRef.current = ctrl;

    const onResize = () => ctrl.resize();
    window.addEventListener('resize', onResize, { passive: true });

    return () => {
      window.removeEventListener('resize', onResize);
      ctrl.dispose();
      controllerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [is3DActive]);

  // Sync interactive slider parameters into 3D scene
  useEffect(() => {
    controllerRef.current?.setParams(params);
  }, [params]);

  // Drive scroll progress (0..1) -> camera spline & active chapter
  useEffect(() => {
    let rafPending = false;

    const updateScroll = () => {
      rafPending = false;
      const doc = document.documentElement;
      const maxScroll = Math.max(doc.scrollHeight - window.innerHeight, 1);
      const t = Math.max(0, Math.min(1, window.scrollY / maxScroll));
      setScrollPct(Math.round(t * 100));
      controllerRef.current?.setScrollProgress(t);

      // Determine nearest chapter section
      const mid = window.innerHeight * 0.45;
      let bestIdx = 0;
      let bestDist = Infinity;
      sectionRefs.current.forEach((el, idx) => {
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const dist = Math.abs(rect.top + rect.height * 0.35 - mid);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = idx;
        }
      });
      setActiveIndex(bestIdx);
    };

    const onScroll = () => {
      if (rafPending) return;
      rafPending = true;
      requestAnimationFrame(updateScroll);
    };

    updateScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // ESC closes Detail Drawer
  useEffect(() => {
    if (!drawerChapter) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerChapter(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerChapter]);

  const jumpToChapter = useCallback((idx: number) => {
    setActiveIndex(idx);
    controllerRef.current?.jumpToChapter(idx);
    const target = sectionRefs.current[idx];
    if (target) {
      target.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' });
    }
  }, [prefersReducedMotion]);

  const updateParam = useCallback(<K extends keyof ScrollTideParams>(key: K, value: ScrollTideParams[K]) => {
    setParams((prev) => ({ ...prev, [key]: value }));
  }, []);

  const renderChapterControls = (chapterId: ScrollTideChapterId) => {
    if (chapterId === 'hero') {
      return (
        <div className="space-y-3 pt-2 border-t border-white/10">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#96a4b3]">Core Spin Pulse</span>
            <span className="font-mono-tabular text-[#e2a45b]">{params.corePulseSpeed.toFixed(1)}×</span>
          </div>
          <input
            type="range"
            min={0.2}
            max={3.0}
            step={0.1}
            value={params.corePulseSpeed}
            onChange={(e) => updateParam('corePulseSpeed', Number(e.target.value))}
            aria-label="Core Spin Pulse"
            className="studio-slider w-full"
          />
          <label className="flex items-center justify-between text-xs text-[#b5c0cc] cursor-pointer">
            <span>Cinematic Camera Drift</span>
            <input
              type="checkbox"
              checked={params.autoDrift}
              onChange={(e) => updateParam('autoDrift', e.target.checked)}
              className="accent-[#e2a45b] w-4 h-4 rounded cursor-pointer"
            />
          </label>
        </div>
      );
    }
    if (chapterId === 'engineering') {
      return (
        <div className="space-y-2 pt-2 border-t border-white/10">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#96a4b3]">6-DOF Joint Sweep</span>
            <span className="font-mono-tabular text-[#5ce3e8]">{Math.round(params.armSweep * 65)}°</span>
          </div>
          <input
            type="range"
            min={-1}
            max={1}
            step={0.05}
            value={params.armSweep}
            onChange={(e) => updateParam('armSweep', Number(e.target.value))}
            aria-label="6-DOF Joint Sweep"
            className="studio-slider w-full"
          />
        </div>
      );
    }
    if (chapterId === 'energy') {
      return (
        <div className="space-y-2 pt-2 border-t border-white/10">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#96a4b3]">Turbine Rotor Speed</span>
            <span className="font-mono-tabular text-[#e2a45b]">{params.turbineRpm.toFixed(1)}× RPM</span>
          </div>
          <input
            type="range"
            min={0}
            max={4}
            step={0.1}
            value={params.turbineRpm}
            onChange={(e) => updateParam('turbineRpm', Number(e.target.value))}
            aria-label="Turbine Rotor Speed"
            className="studio-slider w-full"
          />
        </div>
      );
    }
    if (chapterId === 'ai') {
      return (
        <div className="space-y-2 pt-2 border-t border-white/10">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#96a4b3]">Neural Core Glow</span>
            <span className="font-mono-tabular text-[#5ce3e8]">{Math.round(params.neuralGlow * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.2}
            max={2}
            step={0.1}
            value={params.neuralGlow}
            onChange={(e) => updateParam('neuralGlow', Number(e.target.value))}
            aria-label="Neural Core Glow"
            className="studio-slider w-full"
          />
        </div>
      );
    }
    if (chapterId === 'research') {
      return (
        <div className="space-y-2 pt-2 border-t border-white/10">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#96a4b3]">Biosensor & Core Pulse</span>
            <span className="font-mono-tabular text-[#e2a45b]">{params.corePulseSpeed.toFixed(1)}×</span>
          </div>
          <input
            type="range"
            min={0.2}
            max={3.0}
            step={0.1}
            value={params.corePulseSpeed}
            onChange={(e) => updateParam('corePulseSpeed', Number(e.target.value))}
            aria-label="Biosensor & Core Pulse"
            className="studio-slider w-full"
          />
        </div>
      );
    }
    if (chapterId === 'command') {
      return (
        <div className="space-y-2 pt-2 border-t border-white/10">
          <label className="flex items-center justify-between text-xs text-[#b5c0cc] cursor-pointer">
            <span>Orbital Constellation Drift</span>
            <input
              type="checkbox"
              checked={params.autoDrift}
              onChange={(e) => updateParam('autoDrift', e.target.checked)}
              className="accent-[#e2a45b] w-4 h-4 rounded cursor-pointer"
            />
          </label>
        </div>
      );
    }
    return (
      <div className="space-y-2 pt-2 border-t border-white/10">
        <div className="flex items-center justify-between text-xs">
          <span className="text-[#96a4b3]">Exploded Layer Separation</span>
          <span className="font-mono-tabular text-[#e2a45b]">{Math.round(params.explodeFactor * 100)}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={params.explodeFactor}
          onChange={(e) => updateParam('explodeFactor', Number(e.target.value))}
          aria-label="Exploded Layer Separation"
          className="studio-slider w-full"
        />
      </div>
    );
  };

  return (
    <div
      data-testid="scrolltide-root"
      className="relative min-h-screen w-full bg-[#0d1014] text-[#f5f3ec] overflow-x-hidden"
    >
      {/* Photorealistic Nature & Engineering Backdrop (blends cinematically over 3D scene) */}
      {(() => {
        const activeId = SCROLLTIDE_CHAPTERS[activeIndex]?.id ?? 'hero';
        const backdropSrc = CHAPTER_NATURE_BACKDROPS[activeId];
        return (
          <img
            key={backdropSrc}
            src={backdropSrc}
            alt=""
            aria-hidden="true"
            className={`pointer-events-none fixed inset-0 z-[1] h-full w-full object-cover transition-opacity duration-700 ${
              is3DActive ? 'opacity-28 mix-blend-screen' : 'opacity-40'
            }`}
          />
        );
      })()}

      {/* Optional Higgsfield MAGI-2 Atmospheric Loop (silent, non-blocking, hidden if not uploaded) */}
      <CinematicMediaBackdrop
        filename="hero-universe.mp4"
        videoUrl={publishedAssets[SCROLLTIDE_CHAPTERS[activeIndex]?.id]?.url}
        className="fixed inset-0 z-0 h-full w-full"
      />

      {/* Fixed 3D WebGL Canvas Stage */}
      {is3DActive && (
        <>
          <canvas
            ref={canvasRef}
            data-testid="scrolltide-canvas"
            aria-label="Interactive Scrolltide 3D Scene"
            className="fixed inset-0 z-0 h-full w-full block cursor-grab active:cursor-grabbing"
          />
          <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[1] cinematic-vignette" />
        </>
      )}

      {/* Floating Top Glass Navigation Pill */}
      <nav
        aria-label="Scrolltide Chapters"
        className="fixed top-3 left-3 right-3 z-30 rounded-xl border border-white/12 bg-[#11161d]/92 backdrop-blur-xl shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between gap-2 px-3 py-2">
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-[#f5f3ec] hover:bg-white/10 cursor-pointer"
              aria-label="Back to Hub"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#e2a45b]" />
              <span className="hidden sm:inline">Hub</span>
            </button>
            <span className="font-display text-sm sm:text-base font-bold tracking-tight text-[#f5f3ec]">
              Scrolltide
            </span>
          </div>

          {/* Chapter Jump Pills */}
          <div className="flex items-center gap-1 overflow-x-auto universe-scroll py-0.5">
            {SCROLLTIDE_CHAPTERS.map((ch, idx) => {
              const active = activeIndex === idx;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => jumpToChapter(idx)}
                  aria-current={active ? 'step' : undefined}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#e2a45b]/22 text-[#fae4be]'
                      : 'text-[#aeb9c4] hover:bg-white/6 hover:text-white'
                  }`}
                >
                  {CHAPTER_ICONS[ch.id]}
                  <span className="hidden md:inline">{ch.shortLabel}</span>
                  <span className="md:hidden font-mono-tabular">0{idx + 1}</span>
                </button>
              );
            })}
          </div>

          {/* Right Controls: Cinematic Studio + 2D/3D Toggle + Scroll % */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setStudioOpen(true)}
              data-testid="scrolltide-studio-btn"
              title="Open Cinematic Studio (Higgsfield MAGI-2)"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-[#e4e9ef] hover:bg-white/10 cursor-pointer"
            >
              <Film className="w-3.5 h-3.5 text-[#e2a45b]" />
              <span className="hidden sm:inline">Studio</span>
            </button>
            <button
              type="button"
              onClick={() => setMode2D((v) => !v)}
              disabled={!webglSupported}
              data-testid="scrolltide-mode-toggle"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-[#e4e9ef] hover:bg-white/10 cursor-pointer disabled:opacity-50"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#5ce3e8]" />
              <span>{is3DActive ? '2D Bento' : '3D Scene'}</span>
            </button>
            <span
              data-testid="scrolltide-progress-pct"
              className="font-mono-tabular text-xs font-semibold text-[#e2a45b] min-w-[3ch] text-right"
            >
              {scrollPct}%
            </span>
          </div>
        </div>

        {/* 2px Amber Scroll-Tide Progress Bar */}
        <div className="h-[2px] w-full bg-white/5">
          <div
            className="h-full bg-[#e2a45b] transition-[width] duration-100"
            style={{ width: `${scrollPct}%` }}
          />
        </div>
      </nav>

      {/* Main Content: 3D Asymmetric Scroll Chapters OR 2D Bento Grid Fallback */}
      {is3DActive ? (
        <div className="relative z-10 pointer-events-none pt-16">
          {SCROLLTIDE_CHAPTERS.map((ch, idx) => {
            const isRight = ch.align === 'right';
            return (
              <section
                key={ch.id}
                ref={(el) => {
                  sectionRefs.current[idx] = el;
                }}
                aria-label={ch.title}
                className={`min-h-screen flex items-center px-4 sm:px-8 lg:px-14 py-20 ${
                  isRight ? 'justify-end' : 'justify-start'
                }`}
              >
                <article className="pointer-events-auto w-full max-w-md rounded-2xl border border-white/10 bg-[#141a22]/90 backdrop-blur-xl p-6 shadow-2xl space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular text-[11px] uppercase tracking-[0.2em] text-[#e2a45b]">
                      {ch.eyebrow}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#6dd492]/15 px-2 py-0.5 font-mono-tabular text-[10px] text-[#bdf5d0]">
                      LIVE
                    </span>
                  </div>

                  <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#f5f3ec]">
                    {ch.title}
                  </h2>

                  <p className="text-sm leading-relaxed text-[#b5c0cc]">{ch.summary}</p>

                  {/* Telemetry Badges */}
                  <div className="grid grid-cols-2 gap-2">
                    {ch.telemetry.map((t) => (
                      <div
                        key={t.label}
                        className="rounded-xl border border-white/10 bg-[#10151c]/85 px-3 py-2"
                      >
                        <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#96a4b3]">
                          {t.label}
                        </div>
                        <div
                          className={`font-mono-tabular text-xs font-semibold mt-0.5 ${
                            t.tone === 'cyan'
                              ? 'text-[#5ce3e8]'
                              : t.tone === 'green'
                              ? 'text-[#6dd492]'
                              : 'text-[#e2a45b]'
                          }`}
                        >
                          {t.value}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Interactive 3D Controls */}
                  {renderChapterControls(ch.id)}

                  {/* Actions */}
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setDrawerChapter(ch)}
                      data-testid={`scrolltide-details-${ch.id}`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#e2a45b] px-4 py-2 text-xs font-semibold text-[#12161c] hover:bg-[#eeb771] transition-colors cursor-pointer"
                    >
                      <span>Open Details</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>

                    {idx < SCROLLTIDE_CHAPTERS.length - 1 ? (
                      <button
                        type="button"
                        onClick={() => jumpToChapter(idx + 1)}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-[#e4e9ef] hover:bg-white/10 transition-colors cursor-pointer"
                      >
                        <span>Next</span>
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => jumpToChapter(0)}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-[#e4e9ef] hover:bg-white/10 transition-colors cursor-pointer"
                      >
                        <span>Back to Top</span>
                      </button>
                    )}
                  </div>
                </article>
              </section>
            );
          })}
        </div>
      ) : (
        /* Clean 2D Bento Grid Fallback (WebGL unavailable or 2D Mode toggled) */
        <div
          data-testid="scrolltide-2d-bento"
          className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 pt-24 pb-16 space-y-6"
        >
          <div className="rounded-2xl border border-[#e2a45b]/25 bg-[#10151c]/95 p-6">
            <div className="font-mono-tabular text-[11px] uppercase tracking-[0.2em] text-[#e2a45b]">
              SYLVA-GLASS · 2D BENTO WORKSPACE
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#f5f3ec] mt-1">
              Scrolltide Engineering Chapters
            </h1>
            <p className="text-sm text-[#b5c0cc] mt-2">
              {webglLost
                ? 'WebGL context was released — displaying the 2D Bento fallback.'
                : 'Accessible 2D Bento view of all 7 Scrolltide stations.'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {SCROLLTIDE_CHAPTERS.map((ch, idx) => (
              <article
                key={ch.id}
                ref={(el) => {
                  sectionRefs.current[idx] = el;
                }}
                className="rounded-2xl border border-white/10 bg-[#141a22] p-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2.5">
                  <div className="font-mono-tabular text-[11px] uppercase tracking-[0.2em] text-[#e2a45b]">
                    {ch.eyebrow}
                  </div>
                  <h2 className="font-display text-xl font-bold text-[#f5f3ec]">{ch.title}</h2>
                  <p className="text-sm text-[#b5c0cc] leading-relaxed">{ch.summary}</p>
                </div>

                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    {ch.telemetry.map((t) => (
                      <div key={t.label} className="rounded-lg border border-white/10 bg-[#10151c] px-2.5 py-1.5">
                        <div className="font-mono-tabular text-[10px] text-[#96a4b3]">{t.label}</div>
                        <div className="font-mono-tabular text-xs text-[#5ce3e8] font-semibold">{t.value}</div>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setDrawerChapter(ch)}
                    className="w-full rounded-lg bg-[#e2a45b] px-4 py-2 text-xs font-semibold text-[#12161c] hover:bg-[#eeb771] transition-colors cursor-pointer"
                  >
                    Open Details
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* Expandable Detail Drawer */}
      {drawerChapter && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={drawerChapter.title}
          data-testid="scrolltide-detail-drawer"
          className="fixed inset-x-3 top-20 bottom-4 z-40 rounded-2xl border border-[#e2a45b]/25 bg-[#10151c]/95 backdrop-blur-xl shadow-2xl flex flex-col overflow-hidden max-w-3xl mx-auto"
        >
          <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
            <div>
              <div className="font-mono-tabular text-[11px] uppercase tracking-[0.2em] text-[#e2a45b]">
                {drawerChapter.eyebrow}
              </div>
              <h3 className="font-display text-xl sm:text-2xl font-bold text-[#f5f3ec] mt-0.5">
                {drawerChapter.title}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setDrawerChapter(null)}
              aria-label="Close details"
              className="p-2 rounded-lg border border-white/12 bg-white/5 text-[#b5c0cc] hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto universe-scroll p-6 space-y-6">
            <p className="text-sm sm:text-base leading-relaxed text-[#b5c0cc]">
              {drawerChapter.details.overview}
            </p>

            <div className="rounded-xl border border-white/10 bg-[#141a22] p-4 space-y-2.5">
              <div className="font-mono-tabular text-[11px] uppercase tracking-[0.18em] text-[#5ce3e8]">
                System Specifications
              </div>
              <ul className="space-y-2">
                {drawerChapter.details.specs.map((spec) => (
                  <li key={spec} className="flex items-start gap-2 text-sm text-[#f5f3ec]">
                    <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#e2a45b] shrink-0" />
                    <span>{spec}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#141a22] p-4">
              <div className="font-mono-tabular text-[11px] uppercase tracking-[0.18em] text-[#e2a45b] mb-2">
                Live Scene Control
              </div>
              {renderChapterControls(drawerChapter.id)}
            </div>

            <div className="rounded-xl border border-[#5ce3e8]/25 bg-[#111923] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="font-mono-tabular text-[11px] uppercase tracking-[0.18em] text-[#5ce3e8]">
                  Google AI Studio · Live Chapter Brief
                </div>
                <button
                  type="button"
                  disabled={aiBriefLoading}
                  onClick={() => handleGenerateAiBrief(drawerChapter)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#5ce3e8]/18 border border-[#5ce3e8]/45 px-3 py-1.5 text-xs font-semibold text-[#5ce3e8] hover:bg-[#5ce3e8]/28 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{aiBriefLoading ? 'Generating…' : 'Generate AI Brief'}</span>
                </button>
              </div>
              {aiBrief && (
                <p className="text-xs sm:text-sm leading-relaxed text-[#dbe6f5] whitespace-pre-line">
                  {aiBrief}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-white/10 bg-[#0d1014]/60">
            <button
              type="button"
              onClick={() => setDrawerChapter(null)}
              className="rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-[#e4e9ef] hover:bg-white/10 cursor-pointer"
            >
              Close (ESC)
            </button>
            {drawerChapter.details.hubTab && (
              <button
                type="button"
                onClick={() => {
                  const target = drawerChapter.details.hubTab!;
                  setDrawerChapter(null);
                  onNavigate(target);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#e2a45b] px-5 py-2 text-xs font-semibold text-[#12161c] hover:bg-[#eeb771] cursor-pointer"
              >
                <span>{drawerChapter.details.hubLabel}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}
      <CinematicStudioPanel
        isOpen={studioOpen}
        onClose={() => setStudioOpen(false)}
        onPublishedChange={() => setPublishedAssets(listPublishedAssets())}
      />
    </div>
  );
};
