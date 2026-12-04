import React, { useState } from 'react';
import {
  Wind,
  Cpu,
  BrainCircuit,
  Compass,
  Layers,
  ArrowUpRight,
  Sunrise,
  Waves,
  Trees,
  Crosshair,
  Sparkles,
  Film,
} from 'lucide-react';
import { dayPartFor } from '../../lib/dayPart';
import { AIGateway } from '../../services/ai/aiGateway';

export interface NatureEngineeringShowcaseProps {
  activeProjectsCount: number;
  openTasksCount: number;
  roboticsRecordsCount: number;
  neoMemoriesCount: number;
  hasPvTelemetry: boolean;
  onNavigate: (tab: string) => void;
  greeting?: string;
  statusSummary?: string;
  onOpenFocus?: () => void;
  onOpenStudio?: () => void;
  variant?: 'hero' | 'pillars' | 'all';
}

type NatureMoodId = 'sunrise' | 'ocean' | 'forest' | 'wind';

interface NatureMood {
  id: NatureMoodId;
  label: string;
  subtitle: string;
  imageUrl: string;
  gradient: string;
  accent: string;
  icon: React.ElementType;
}

const NATURE_MOODS: NatureMood[] = [
  {
    id: 'sunrise',
    label: 'Mountain Sunrise',
    subtitle: 'Alpine ridge thermal updrafts · Clean dawn clarity',
    imageUrl: '/media/nature/mountain-sunrise.jpg',
    gradient:
      'radial-gradient(circle at 78% 22%, rgba(226,164,91,0.30), rgba(92,227,232,0.10) 42%, rgba(9,13,20,0.92) 82%)',
    accent: '#e2a45b',
    icon: Sunrise,
  },
  {
    id: 'ocean',
    label: 'Ocean Horizon',
    subtitle: 'Offshore laminar flow · Deep pelagic stillness',
    imageUrl: '/media/nature/ocean-horizon.jpg',
    gradient:
      'radial-gradient(circle at 72% 28%, rgba(59,232,255,0.26), rgba(45,108,223,0.14) 45%, rgba(7,11,19,0.94) 84%)',
    accent: '#3BE8FF',
    icon: Waves,
  },
  {
    id: 'forest',
    label: 'Forest Mist',
    subtitle: 'Sylva-Glass canopy · Quiet bio-inspired equilibrium',
    imageUrl: '/media/nature/forest-mist.jpg',
    gradient:
      'radial-gradient(circle at 74% 25%, rgba(79,195,184,0.26), rgba(34,197,94,0.10) 45%, rgba(8,14,16,0.94) 84%)',
    accent: '#4fc3b8',
    icon: Trees,
  },
  {
    id: 'wind',
    label: 'Wind & Valley',
    subtitle: 'Pawan Shakti turbine corridor · Kinetic energy harvest',
    imageUrl: '/media/nature/wind-valley.jpg',
    gradient:
      'radial-gradient(circle at 76% 24%, rgba(124,92,255,0.26), rgba(92,227,232,0.12) 45%, rgba(8,11,18,0.94) 84%)',
    accent: '#9C84FF',
    icon: Wind,
  },
];

export const NatureEngineeringShowcase: React.FC<NatureEngineeringShowcaseProps> = ({
  activeProjectsCount,
  openTasksCount,
  roboticsRecordsCount,
  neoMemoriesCount,
  hasPvTelemetry,
  onNavigate,
  greeting,
  statusSummary,
  onOpenFocus,
  onOpenStudio,
  variant = 'all',
}) => {
  const [moodId, setMoodId] = useState<NatureMoodId>('sunrise');
  const [aiBrief, setAiBrief] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const activeMood = NATURE_MOODS.find((m) => m.id === moodId) ?? NATURE_MOODS[0];
  const dayPart = dayPartFor(new Date().getHours());
  const showHero = variant === 'hero' || variant === 'all';
  const showPillars = variant === 'pillars' || variant === 'all';

  const handleGenerateDailyBrief = async () => {
    setAiLoading(true);
    try {
      const res = await AIGateway.executePrompt(
        `Give a crisp 3-sentence Google AI Studio founder command brief for Yashwanth (${dayPart}, ${activeMood.label} focus). Live counts: ${activeProjectsCount} active projects, ${openTasksCount} open tasks, ${roboticsRecordsCount} robotics lab records, ${neoMemoriesCount} memories.`,
        { provider: 'gemini', mode: 'engineering' }
      );
      setAiBrief(res.text || 'Command brief ready.');
    } catch {
      setAiBrief('Google AI Studio is currently unreachable. Sign in or check connection to generate a live brief.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <section
      aria-label={variant === 'hero' ? 'Yashwanth Engineering and Nature Hero' : 'Real-World Engineering Pillars'}
      className="relative z-20 space-y-6"
    >
      {/* Open Nature & Cinematic Horizon Banner */}
      {showHero && (
      <div
        className="relative overflow-hidden rounded-3xl border border-white/14 p-6 sm:p-10 lg:p-12 shadow-[0_24px_70px_rgba(0,0,0,0.55)] transition-all duration-500 min-h-[340px] flex flex-col justify-end"
        style={{ background: activeMood.gradient }}
      >
        {/* Photorealistic Nature & Engineering Backdrop with smooth crossfade */}
        {NATURE_MOODS.map((mood) => (
          <img
            key={mood.id}
            src={mood.imageUrl}
            alt=""
            aria-hidden="true"
            loading={mood.id === 'sunrise' ? 'eager' : 'lazy'}
            className={`pointer-events-none absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ${
              mood.id === moodId ? 'opacity-65' : 'opacity-0'
            }`}
          />
        ))}
        {/* Atmospheric Readability Scrim */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#070a11]/92 via-[#090d16]/72 to-[#090d16]/35"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070a11]/88 via-transparent to-[#070a11]/35"
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="space-y-3.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-white/15 bg-black/25 text-[11px] font-mono uppercase tracking-[0.16em] text-[#E6F1FF]">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: activeMood.accent }}
                />
                <span>{activeMood.label} · {dayPart}</span>
              </div>
              {statusSummary && (
                <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#A8B8D0]">
                  {statusSummary}
                </span>
              )}
            </div>
            <h2 className="text-2xl sm:text-4xl font-bold font-display text-[#f5f3ec] tracking-tight leading-[1.12]">
              {greeting || 'Yashwanth — The Engineering Universe'}
            </h2>
            <p className="text-sm sm:text-base text-[#C8D4E6] leading-relaxed">
              {activeMood.subtitle}. Robotics, renewable wind systems, and calm real-world execution —
              open, uncluttered, and ready when you are.
            </p>

            {/* Mood Selector Pills */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {NATURE_MOODS.map((mood) => {
                const Icon = mood.icon;
                const active = mood.id === moodId;
                return (
                  <button
                    key={mood.id}
                    type="button"
                    onClick={() => setMoodId(mood.id)}
                    aria-pressed={active}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                      active
                        ? 'bg-white/16 border-white/40 text-white shadow-sm'
                        : 'bg-black/25 border-white/10 text-[#A8B8D0] hover:text-white hover:border-white/25'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" style={{ color: mood.accent }} aria-hidden="true" />
                    <span>{mood.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary 3D Experience Launchers */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('universe')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#e2a45b] text-[#12161c] text-xs font-bold hover:bg-[#eeb771] transition-colors cursor-pointer shadow-lg whitespace-nowrap"
            >
              <Compass className="w-4 h-4" aria-hidden="true" />
              <span>Enter 3D Universe</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('scrolltide')}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl border border-white/20 bg-black/30 text-[#f5f3ec] text-xs font-semibold hover:border-[#3BE8FF]/60 hover:text-[#3BE8FF] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Layers className="w-4 h-4 text-[#3BE8FF]" aria-hidden="true" />
              <span>Scrolltide 3D</span>
            </button>
            {onOpenFocus && (
              <button
                type="button"
                onClick={onOpenFocus}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl border border-white/15 bg-black/30 text-[#E6F1FF] text-xs font-semibold hover:border-[#7C5CFF]/60 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <Crosshair className="w-4 h-4 text-[#9C84FF]" aria-hidden="true" />
                <span>Focus Mode</span>
              </button>
            )}
            <button
              type="button"
              disabled={aiLoading}
              onClick={handleGenerateDailyBrief}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl border border-[#5ce3e8]/35 bg-[#5ce3e8]/12 text-[#5ce3e8] text-xs font-semibold hover:bg-[#5ce3e8]/22 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>{aiLoading ? 'AI Studio…' : 'AI Studio Brief'}</span>
            </button>
            {onOpenStudio && (
              <button
                type="button"
                onClick={onOpenStudio}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl border border-[#e2a45b]/35 bg-[#e2a45b]/12 text-[#fae4be] text-xs font-semibold hover:bg-[#e2a45b]/22 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Film className="w-4 h-4 text-[#e2a45b]" aria-hidden="true" />
                <span>Higgsfield Studio</span>
              </button>
            )}
          </div>
        </div>

        {aiBrief && (
          <div className="relative z-10 mt-6 rounded-2xl border border-[#5ce3e8]/30 bg-black/55 backdrop-blur-xl p-4 sm:p-5 text-xs sm:text-sm text-[#e6f1ff] leading-relaxed">
            <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#5ce3e8] mb-1.5">
              Google AI Studio · Live Command Brief
            </div>
            <p className="whitespace-pre-line">{aiBrief}</p>
          </div>
        )}
      </div>
      )}

      {/* Spacious 3-Column Real-World Engineering Pillars */}
      {showPillars && (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pb-4">
        <button
          type="button"
          onClick={() => onNavigate('startup-command')}
          className="group text-left rounded-2xl border border-white/12 bg-[rgba(12,17,26,0.72)] hover:border-[#e2a45b]/50 p-5 sm:p-6 transition-all duration-200 cursor-pointer flex flex-col justify-between gap-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="p-2.5 rounded-xl bg-[#e2a45b]/15 text-[#e2a45b]">
              <Wind className="w-5 h-5" aria-hidden="true" />
            </div>
            <ArrowUpRight className="w-4 h-4 text-[#7A8BA6] group-hover:text-[#e2a45b] transition-colors" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h4 className="text-base font-bold font-heading text-[#f5f3ec]">Pawan Shakti · Wind Energy</h4>
            <p className="text-xs text-[#96a4b3] leading-relaxed">
              V3F blade telemetry, TRL milestones, and renewable microgrid planning.
            </p>
          </div>
          <div className="text-[11px] font-mono text-[#e2a45b]">
            {hasPvTelemetry ? 'PV & Wind Telemetry Active' : 'Open Energy Command →'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('robotics-lab')}
          className="group text-left rounded-2xl border border-white/12 bg-[rgba(12,17,26,0.72)] hover:border-[#3BE8FF]/50 p-5 sm:p-6 transition-all duration-200 cursor-pointer flex flex-col justify-between gap-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="p-2.5 rounded-xl bg-[#3BE8FF]/15 text-[#3BE8FF]">
              <Cpu className="w-5 h-5" aria-hidden="true" />
            </div>
            <ArrowUpRight className="w-4 h-4 text-[#7A8BA6] group-hover:text-[#3BE8FF] transition-colors" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h4 className="text-base font-bold font-heading text-[#f5f3ec]">Robotics &amp; Embedded Lab</h4>
            <p className="text-xs text-[#96a4b3] leading-relaxed">
              AgileX PiPER 6-DOF arm, ROS 2 swarm autonomy, and AWR2944 mmWave radar.
            </p>
          </div>
          <div className="text-[11px] font-mono text-[#3BE8FF]">
            {roboticsRecordsCount} lab records · {activeProjectsCount} active projects
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('buddy')}
          className="group text-left rounded-2xl border border-white/12 bg-[rgba(12,17,26,0.72)] hover:border-[#7C5CFF]/50 p-5 sm:p-6 transition-all duration-200 cursor-pointer flex flex-col justify-between gap-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="p-2.5 rounded-xl bg-[#7C5CFF]/18 text-[#9C84FF]">
              <BrainCircuit className="w-5 h-5" aria-hidden="true" />
            </div>
            <ArrowUpRight className="w-4 h-4 text-[#7A8BA6] group-hover:text-[#9C84FF] transition-colors" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h4 className="text-base font-bold font-heading text-[#f5f3ec]">JARVIS &amp; Memory Vault</h4>
            <p className="text-xs text-[#96a4b3] leading-relaxed">
              Personal 3D AI companion, Neo 1 knowledge graph, and daily execution compass.
            </p>
          </div>
          <div className="text-[11px] font-mono text-[#9C84FF]">
            {neoMemoriesCount} memories · {openTasksCount} open tasks
          </div>
        </button>
      </div>
      )}
    </section>
  );
};
