/**
 * PROJECT JARVIS 4.0 — Dedicated Companion Interface (/buddy)
 * Minimalist focal stage: 3D companion core, natural conversation stream,
 * voice toggle, quick shortcuts, and progressive disclosure drawers for
 * Activity Timeline, Memory Vault, Platform Awareness, Proactive Schedule & Personality.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Bot,
  Brain,
  Check,
  Clock,
  Compass,
  Download,
  FileText,
  Mic,
  MicOff,
  Plus,
  RefreshCw,
  Send,
  Settings2,
  Shield,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
  Zap,
  ImagePlus,
} from 'lucide-react';
import { BuddyCoreScene } from '../components/buddy/BuddyCoreScene';
import { ProviderGatewayModal } from '../components/buddy/ProviderGatewayModal';
import { SafeMarkdown } from '../components/common/SafeMarkdown';
import { openUniverseStation } from '../lib/universeConfig';
import { prepareImageFile, type PreparedImageAttachment } from '../lib/imageUpload';
import { CompanionService } from '../services/companion/companionService';
import { AIGateway } from '../services/ai/aiGateway';
import { LocalAgentClient } from '../services/ai/localAgentClient';
import { VoiceCompanionController, getVoiceCapabilities } from '../services/voiceCompanionService';
import type { TaskRouteCategory } from '../lib/modelRouter5';
import {
  BUDDY_VISUAL_STATES,
  DEFAULT_COMPANION_SETTINGS,
  JARVIS_IDENTITY,
  PERSONALITY_PRESETS,
  type PersonalityPresetKey,
} from '../lib/companionIdentity';
import { COMPANION_AGENTS } from '../lib/companionAgents';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { JARVIS_MODES, getJarvisMode, type JarvisModeId } from '../lib/jarvis/modes';
import { memoryEvidenceClass } from '../lib/jarvis/memoryPolicy';
import { BriefingView } from '../components/jarvis-os/BriefingView';
import { GymView } from '../components/jarvis-os/GymView';
import { MemoryView } from '../components/jarvis-os/MemoryView';
import { WeeklyView } from '../components/jarvis-os/WeeklyView';
import { MessageSquare, Sun as SunIcon, Dumbbell, Brain as BrainIcon, BarChart3, Terminal } from 'lucide-react';
import {
  OPENJARVIS_AGENTS,
  OPENJARVIS_SKILLS,
  getOpenJarvisUrl,
  setOpenJarvisUrl,
  probeOpenJarvisLocal,
  type OpenJarvisAgentId,
} from '../lib/openJarvis';

type JarvisViewId = 'talk' | 'briefing' | 'gym' | 'memory' | 'weekly';
const JARVIS_VIEWS: { id: JarvisViewId; label: string; icon: React.ElementType }[] = [
  { id: 'talk', label: 'Talk', icon: MessageSquare },
  { id: 'briefing', label: 'Daily briefing', icon: SunIcon },
  { id: 'gym', label: 'Thinking Gym', icon: Dumbbell },
  { id: 'memory', label: 'Memory', icon: BrainIcon },
  { id: 'weekly', label: 'Weekly', icon: BarChart3 },
];
import { COMPANION_MEMORY_CATEGORIES } from '../lib/memoryExtractor';
import { EXTRA_CLOUD_UPDATE_EVENT, listenExtraBroadcasts } from '../services/sync/extraCloudSync';
import type { CredentialStatusItem } from '../lib/awarenessCore';
import type {
  AIChatMessage,
  AwarenessSourceRecord,
  BuddyAgentRole,
  BuddyVisualState,
  CompanionMemoryCategory,
  CompanionMemoryRecord,
  CompanionTimelineItem,
  CompanionTimelineKind,
  JarvisCompanionSettings,
  NavigationTab,
} from '../types';

interface BuddyPageProps {
  onNavigate?: (tab: NavigationTab) => void;
}

const KIND_BADGE: Record<CompanionTimelineKind, { label: string; cls: string }> = {
  live_observation: { label: 'Observed', cls: 'bg-sky-500/15 text-sky-300 border-sky-400/30' },
  historical_info: { label: 'Historical', cls: 'bg-slate-500/15 text-slate-300 border-slate-400/30' },
  ai_inference: { label: 'Inferred', cls: 'bg-violet-500/15 text-violet-300 border-violet-400/30' },
  recommendation: { label: 'Recommended', cls: 'bg-amber-500/15 text-amber-300 border-amber-400/30' },
  pending_approval: { label: 'Approval Needed', cls: 'bg-orange-500/20 text-orange-200 border-orange-400/40' },
  executed_action: { label: 'Executed', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30' },
  learned_memory: { label: 'Learned', cls: 'bg-cyan-500/15 text-cyan-300 border-cyan-400/30' },
  error: { label: 'Error', cls: 'bg-rose-500/15 text-rose-300 border-rose-400/30' },
};

export const BuddyPage: React.FC<BuddyPageProps> = ({ onNavigate }) => {
  const [settings, setSettings] = useState<JarvisCompanionSettings>(DEFAULT_COMPANION_SETTINGS);
  const [messages, setMessages] = useState<AIChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [streamingReply, setStreamingReply] = useState('');
  const [selectedAgent, setSelectedAgent] = useState<BuddyAgentRole | 'auto'>('auto');
  const [jarvisView, setJarvisView] = useState<JarvisViewId>('talk');
  const [modeId, setModeId] = useState<JarvisModeId>('talk');
  // Live count of AI-suggested memories awaiting the user's review.
  const pendingMemoryReviews =
    useLiveQuery(
      () => db.companion_memories.filter((m) => memoryEvidenceClass(m) === 'suggestion').count(),
      []
    ) ?? 0;
  const [visualState, setVisualState] = useState<BuddyVisualState>('idle');
  const [micActive, setMicActive] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [speakingActive, setSpeakingActive] = useState(false);
  const [busyText, setBusyText] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [memories, setMemories] = useState<CompanionMemoryRecord[]>([]);
  const [timeline, setTimeline] = useState<CompanionTimelineItem[]>([]);
  const [awarenessSources, setAwarenessSources] = useState<AwarenessSourceRecord[]>([]);
  const [credentials, setCredentials] = useState<CredentialStatusItem[]>([]);
  const [topInsight, setTopInsight] = useState<{
    title: string;
    detail: string;
    kind: 'critical' | 'attention' | 'briefing' | 'clear';
  }>({
    title: 'Standing by across your workspace',
    detail: 'Ask what matters right now or tap a shortcut below.',
    kind: 'clear',
  });

  // Progressive disclosure UI drawers (hidden until opened)
  const [showTimelineDrawer, setShowTimelineDrawer] = useState(false);
  const [timelineFilter, setTimelineFilter] = useState<'all' | CompanionTimelineKind>('all');
  const [showStudioModal, setShowStudioModal] = useState(false);
  const [studioTab, setStudioTab] = useState<'personality' | 'memory' | 'awareness' | 'schedule' | 'security'>('personality');
  const [showGatewayModal, setShowGatewayModal] = useState(false);
  const [gatewayInitialTab, setGatewayInitialTab] = useState<'reliability' | 'providers' | 'local'>('providers');

  // JARVIS 5.0 Gateway / Local Runtime & Stream Control state
  const [routeCategory, setRouteCategory] = useState<'AUTO' | TaskRouteCategory>('AUTO');
  const [privateOfflineOnly, setPrivateOfflineOnly] = useState(false);
  const [systemStatusPill, setSystemStatusPill] = useState<'LOCAL ONLINE' | 'CLOUD ONLINE' | 'CHECKING' | 'DEGRADED' | 'OFFLINE'>('CHECKING');
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [attachedImages, setAttachedImages] = useState<PreparedImageAttachment[]>([]);
  const [openJarvisAgent, setOpenJarvisAgent] = useState<OpenJarvisAgentId | null>(null);
  const [activeSkills, setActiveSkills] = useState<string[]>([]);
  const [showOpenJarvisPanel, setShowOpenJarvisPanel] = useState(false);
  const [openJarvisUrlInput, setOpenJarvisUrlInput] = useState(() => getOpenJarvisUrl());
  const [openJarvisProbe, setOpenJarvisProbe] = useState<{ reachable: boolean; latencyMs: number | null; models: string[] } | null>(null);
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [diagAudioMsg, setDiagAudioMsg] = useState<string | null>(null);
  const [voiceIndex, setVoiceIndex] = useState(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamAbortRef = useRef<AbortController | null>(null);

  // Memory editing state inside modal
  const [memSearch, setMemSearch] = useState('');
  const [memCategoryFilter, setMemCategoryFilter] = useState<'all' | CompanionMemoryCategory>('all');
  const [newMemCat, setNewMemCat] = useState<CompanionMemoryCategory>('preference');
  const [newMemTitle, setNewMemTitle] = useState('');
  const [newMemContent, setNewMemContent] = useState('');
  const [newMemProject, setNewMemProject] = useState('');
  const [memNotice, setMemNotice] = useState<string | null>(null);

  const voiceRef = useRef<VoiceCompanionController | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const voiceCaps = useMemo(() => getVoiceCapabilities(), []);

  const refreshLocalState = useCallback(async () => {
    const [mems, tl, aware, cfg, proactive] = await Promise.all([
      CompanionService.loadMemories(),
      CompanionService.loadTimeline(60),
      CompanionService.loadCachedAwareness(),
      CompanionService.loadSettings(),
      CompanionService.evaluateLocalProactiveStatus(),
    ]);
    setMemories(mems);
    setTimeline(tl);
    setAwarenessSources(aware);
    setSettings(cfg);
    setTopInsight(proactive.topInsight);
  }, []);

  const refreshSystemStatusPill = useCallback(async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const loc = await LocalAgentClient.probeHealth();
      setSystemStatusPill(loc.online && loc.ollamaReachable ? 'LOCAL ONLINE' : 'OFFLINE');
      return;
    }
    const [loc, cloud] = await Promise.all([
      LocalAgentClient.probeHealth(),
      AIGateway.healthCheck({ includeLocalOllama: false }).catch(() => null),
    ]);
    if (loc.online && loc.ollamaReachable) {
      setSystemStatusPill('LOCAL ONLINE');
      return;
    }
    const hasHealthyCloud = Boolean(cloud?.providers?.some((p) => p.configured && p.status === 'connected'));
    if (hasHealthyCloud) {
      setSystemStatusPill('CLOUD ONLINE');
      return;
    }
    setSystemStatusPill(cloud ? 'DEGRADED' : 'OFFLINE');
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      const [history, overview, proactive] = await Promise.all([
        CompanionService.loadConversationHistory(),
        CompanionService.syncOverview(),
        CompanionService.evaluateLocalProactiveStatus(),
      ]);
      if (!alive) return;
      setMessages(history);
      setMemories(overview.memories);
      setTimeline(overview.timeline);
      setAwarenessSources(overview.awarenessSources);
      setCredentials(overview.credentials);
      setSettings(overview.settings);
      setTopInsight(proactive.topInsight);

      const pendingCount = overview.timeline.filter(
        (t) => t.kind === 'pending_approval' && t.status === 'pending_approval'
      ).length;
      if (pendingCount > 0 || proactive.topInsight.kind === 'critical') {
        setVisualState('attention');
      }
      refreshSystemStatusPill().catch(() => {});

      try {
        const prefill = localStorage.getItem('yash_ai_prefill_prompt');
        if (prefill) {
          setInput(prefill);
          localStorage.removeItem('yash_ai_prefill_prompt');
        }
        const sketchUrl = sessionStorage.getItem('yash_universe_sketch_dataurl');
        if (sketchUrl) {
          sessionStorage.removeItem('yash_universe_sketch_dataurl');
          fetch(sketchUrl)
            .then((r) => r.blob())
            .then((blob) => prepareImageFile(new File([blob], 'studio-whiteboard.png', { type: 'image/png' })))
            .then((prep) => {
              if (!alive) return;
              setAttachedImages((prev) => [...prev, prep].slice(0, 3));
              setRouteCategory('MULTIMODAL');
            })
            .catch(() => {});
        }
      } catch {
        /* ignore storage handoff errors */
      }
    })();

    const onOnlineChange = () => refreshSystemStatusPill().catch(() => {});
    window.addEventListener('online', onOnlineChange);
    window.addEventListener('offline', onOnlineChange);

    const onExtra = () => {
      refreshLocalState().catch(() => {});
    };
    window.addEventListener(EXTRA_CLOUD_UPDATE_EVENT, onExtra);
    const unsubBroadcast = listenExtraBroadcasts(() => {
      refreshLocalState().catch(() => {});
    });

    // Live WebSocket telemetry from local-agent daemon (only when explicitly paired via token)
    let unsubLocalWs: (() => void) | null = null;
    const bindLocalWs = () => {
      unsubLocalWs?.();
      unsubLocalWs = null;
      try {
        if (LocalAgentClient.getConfig().token) {
          unsubLocalWs = LocalAgentClient.subscribeEvents((ev) => {
            const evType = String(ev?.type || ev?.event_type || '');
            if (
              evType === 'connected' ||
              evType === 'status' ||
              evType === 'ollama_ready' ||
              evType === 'model_loaded' ||
              evType === 'model_unloaded' ||
              evType === 'runtime_paused' ||
              evType === 'runtime_resumed' ||
              evType === 'task_completed' ||
              evType === 'approval_executed'
            ) {
              refreshSystemStatusPill().catch(() => {});
            }
            if (
              evType === 'task_completed' ||
              evType === 'task_failed' ||
              evType === 'approval_requested' ||
              evType === 'approval_executed' ||
              evType === 'tool_executed' ||
              evType === 'warning'
            ) {
              refreshLocalState().catch(() => {});
            }
          });
        }
      } catch {
        // ignore storage errors in restricted environments
      }
    };
    bindLocalWs();
    window.addEventListener('jarvis-local-config-changed', bindLocalWs);

    return () => {
      alive = false;
      window.removeEventListener('online', onOnlineChange);
      window.removeEventListener('offline', onOnlineChange);
      window.removeEventListener(EXTRA_CLOUD_UPDATE_EVENT, onExtra);
      window.removeEventListener('jarvis-local-config-changed', bindLocalWs);
      unsubBroadcast();
      unsubLocalWs?.();
      voiceRef.current?.dispose();
    };
  }, [refreshLocalState, refreshSystemStatusPill]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, streamingReply]);

  const handleAttachImages = useCallback(async (files: FileList | File[]) => {
    const list = Array.from(files || []).slice(0, 3);
    if (list.length === 0) return;
    try {
      const prepared = await Promise.all(list.map((f) => prepareImageFile(f)));
      setAttachedImages((prev) => [...prev, ...prepared].slice(0, 3));
      if (routeCategory === 'AUTO') setRouteCategory('MULTIMODAL');
    } catch (err: any) {
      setErrorBanner(err?.message || 'Unable to process image attachment.');
    }
  }, [routeCategory]);

  const handleExportTranscript = async () => {
    const md = [
      `# JARVIS Companion Transcript (${new Date().toISOString().slice(0, 10)})`,
      '',
      ...messages.map((m) => `### ${m.role === 'user' ? 'Yashwanth' : `JARVIS (${m.provider || 'local'})`} — ${m.timestamp}\n\n${m.content}\n`),
    ].join('\n');
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jarvis-transcript-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleClearConversation = async () => {
    AIGateway.cancel();
    setStreamingReply('');
    setErrorBanner(null);
    setInput('');
    setMessages([]);
    setAttachedImages([]);
    setVisualState('idle');
    await CompanionService.saveConversationMessages([], 'executive');
  };

  const handleSend = useCallback(
    async (overrideText?: string) => {
      const rawText = (overrideText ?? input).trim();
      const imagesToSend = overrideText ? [] : attachedImages;
      const text = rawText || (imagesToSend.length > 0 ? 'Analyze the attached image(s) carefully.' : '');
      if (!text || visualState === 'thinking' || visualState === 'working') return;

      // Barge-in stop voice output
      voiceRef.current?.stopSpeaking();
      setErrorBanner(null);
      if (!overrideText) {
        setInput('');
        setAttachedImages([]);
      }

      const userMsg: AIChatMessage = {
        id: `u_${Date.now()}`,
        role: 'user',
        content: text,
        timestamp: new Date().toISOString(),
        images: imagesToSend.length > 0 ? imagesToSend : undefined,
      };
      const nextHistory = [...messages, userMsg];
      setMessages(nextHistory);
      setStreamingReply('');
      setVisualState('thinking');
      setBusyText('Thinking across your workspace & memory...');

      const abortCtrl = new AbortController();
      streamAbortRef.current = abortCtrl;

      try {
        const effectiveRoute =
          routeCategory === 'AUTO'
            ? imagesToSend.length > 0
              ? 'MULTIMODAL'
              : undefined
            : routeCategory;

        const openJarvisParts: string[] = [];
        if (openJarvisAgent) {
          const preset = OPENJARVIS_AGENTS.find((a) => a.id === openJarvisAgent);
          if (preset) openJarvisParts.push(preset.protocol);
        }
        if (activeSkills.length > 0) {
          const skillLines = OPENJARVIS_SKILLS.filter((s) => activeSkills.includes(s.id)).map((s) => s.instruction);
          if (skillLines.length > 0) openJarvisParts.push(skillLines.join('\n'));
        }

        const res = await CompanionService.sendCompanionMessage({
          userMessage: text,
          history: messages,
          explicitAgent: selectedAgent === 'auto' ? undefined : selectedAgent,
          modeId,
          routeCategory: effectiveRoute,
          privateOfflineOnly,
          allowCloudFallback: !privateOfflineOnly,
          extraSystemInstructions: openJarvisParts.length > 0 ? openJarvisParts.join('\n\n') : undefined,
          images: imagesToSend.length > 0 ? imagesToSend : undefined,
          signal: abortCtrl.signal,
          onToken: (partial) => setStreamingReply(partial),
        });
        streamAbortRef.current = null;

        const updatedMessages = [...nextHistory, res.replyMessage];
        setMessages(updatedMessages);
        setStreamingReply('');
        setBusyText(null);
        await CompanionService.saveConversationMessages(updatedMessages, res.agentUsed);
        await refreshLocalState();

        if (res.proposedTimelineItem) {
          setVisualState('attention');
        } else if (settings.voiceEnabled && settings.autoSpeakReplies && voiceCaps.ttsSupported) {
          voiceRef.current?.speak(res.replyMessage.content, settings.voiceRate);
        } else {
          setVisualState('idle');
        }
      } catch (err: any) {
        streamAbortRef.current = null;
        setBusyText(null);
        setStreamingReply('');
        if (err?.name === 'AbortError') {
          setVisualState('idle');
          return;
        }
        setVisualState('error');
        setErrorBanner(err?.message || 'Unable to generate reply.');
      }
    },
    [activeSkills, attachedImages, input, messages, modeId, openJarvisAgent, privateOfflineOnly, refreshLocalState, routeCategory, selectedAgent, settings.autoSpeakReplies, settings.voiceEnabled, settings.voiceRate, visualState, voiceCaps.ttsSupported]
  );

  const handleStopStream = () => {
    streamAbortRef.current?.abort();
    AIGateway.cancel();
    streamAbortRef.current = null;
    setStreamingReply('');
    setBusyText(null);
    setVisualState('idle');
  };

  // The voice controller is created once, so it calls the latest send function through a ref
  // (otherwise spoken messages would use the mode, agent and history from when the mic first started).
  const handleSendRef = useRef(handleSend);
  useEffect(() => {
    handleSendRef.current = handleSend;
  }, [handleSend]);

  // Initialize Voice controller lazily
  const ensureVoiceController = useCallback(() => {
    if (!voiceRef.current) {
      voiceRef.current = new VoiceCompanionController({
        onInterimTranscript: (interim) => setInput(interim),
        onFinalTranscript: (finalText) => {
          setInput(finalText);
          handleSendRef.current(finalText);
        },
        onMicLevel: (lvl) => setMicLevel(lvl),
        onListeningChange: (isOn) => {
          setMicActive(isOn);
          setVisualState(isOn ? 'listening' : 'idle');
        },
        onSpeakingChange: (isSpeaking) => {
          setSpeakingActive(isSpeaking);
          setVisualState(isSpeaking ? 'speaking' : 'idle');
        },
        onError: (msg) => {
          setErrorBanner(msg);
          setVisualState('error');
        },
      });
    }
    return voiceRef.current;
  }, []);

  const toggleMic = useCallback(async () => {
    const vc = ensureVoiceController();
    if (micActive) {
      vc.stopListening();
    } else {
      setErrorBanner(null);
      await vc.startListening();
    }
  }, [ensureVoiceController, micActive]);

  const runAudioSelfTest = useCallback(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setDiagAudioMsg('Browser speechSynthesis is unavailable in this window.');
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const voices = window.speechSynthesis.getVoices();
      const chosen = voices.length > 0 ? voices[voiceIndex % voices.length] : null;
      const utt = new SpeechSynthesisUtterance('JARVIS audio systems online.');
      if (chosen) utt.voice = chosen;
      utt.rate = settings.voiceRate || 1;
      window.speechSynthesis.speak(utt);
      setDiagAudioMsg(`Audio self-test played${chosen ? ` (${chosen.name})` : ''}.`);
    } catch {
      setDiagAudioMsg('Audio self-test failed.');
    }
  }, [settings.voiceRate, voiceIndex]);

  const cycleBrowserVoice = useCallback(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const voices = window.speechSynthesis.getVoices();
    if (voices.length === 0) {
      setDiagAudioMsg('No browser voices loaded yet.');
      return;
    }
    const nextIdx = (voiceIndex + 1) % voices.length;
    setVoiceIndex(nextIdx);
    setDiagAudioMsg(`Voice: ${voices[nextIdx].name}`);
  }, [voiceIndex]);

  // adewaskar/jarvis keyboard controls: Space (talk), Escape (stand down), D (diagnostics), T (audio test), V (cycle voice)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === ' ') {
        e.preventDefault();
        void toggleMic();
      } else if (e.key === 'Escape') {
        handleStopStream();
        voiceRef.current?.stopListening();
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          window.speechSynthesis.cancel();
        }
      } else if (e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        setShowDiagnostics((v) => !v);
      } else if (e.key === 't' || e.key === 'T') {
        e.preventDefault();
        runAudioSelfTest();
      } else if (e.key === 'v' || e.key === 'V') {
        e.preventDefault();
        cycleBrowserVoice();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cycleBrowserVoice, runAudioSelfTest, toggleMic]);

  const handleRefreshAwareness = async () => {
    setVisualState('observing');
    setBusyText('Checking connected platforms...');
    const res = await CompanionService.refreshAwareness();
    setAwarenessSources(res.sources);
    if (res.error) setErrorBanner(res.error);
    await refreshLocalState();
    setBusyText(null);
    setVisualState(res.observationsCreated.length > 0 ? 'attention' : 'idle');
  };

  const handleCreateHandover = async () => {
    setVisualState('working');
    setBusyText('Compiling verified handover document...');
    const bodyLines = [
      `# JARVIS Companion Handover (${new Date().toISOString().slice(0, 10)})`,
      '',
      `## Top Priority`,
      `- ${topInsight.title}: ${topInsight.detail}`,
      '',
      `## Recent Active Memories (${memories.length})`,
      ...memories.slice(0, 8).map((m) => `- **[${m.category}] ${m.title}**: ${m.content}`),
      '',
      `## Connected Platforms`,
      ...awarenessSources.map((s) => `- **${s.id}**: ${s.status}${s.latest_summary ? ` — ${s.latest_summary}` : ''}`),
    ];
    const res = await CompanionService.executeOrProposeAction({
      toolName: 'create_handover_doc',
      args: {
        title: `JARVIS Handover — ${new Date().toISOString().slice(0, 10)}`,
        body: bodyLines.join('\n'),
        area: 'General',
      },
      approvedByHuman: true,
    });
    setBusyText(null);
    await refreshLocalState();
    if (res.status === 'executed') {
      setMessages((prev) => [
        ...prev,
        {
          id: `sys_${Date.now()}`,
          role: 'assistant',
          content: `**Handover document created & verified.** ${res.message} You can open it anytime inside Workspace -> Notes.`,
          timestamp: new Date().toISOString(),
        },
      ]);
      setVisualState('idle');
    } else {
      setErrorBanner(res.message);
      setVisualState('error');
    }
  };

  const handleApproveTimeline = async (item: CompanionTimelineItem) => {
    const toolName = String(item.metadata?.toolName || '');
    const args = (item.metadata?.args || {}) as Record<string, any>;
    setVisualState('working');
    setBusyText(`Executing approved action (${toolName})...`);
    const res = await CompanionService.executeOrProposeAction({
      toolName,
      args,
      approvedByHuman: true,
      timelineId: item.id,
    });
    setBusyText(null);
    await refreshLocalState();
    setVisualState(res.status === 'executed' ? 'idle' : 'error');
    if (res.status !== 'executed') setErrorBanner(res.message);
  };

  const handleRejectTimeline = async (item: CompanionTimelineItem) => {
    await CompanionService.rejectTimelineItem(item.id);
    await refreshLocalState();
  };

  const handleSaveManualMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    setMemNotice(null);
    const res = await CompanionService.saveMemory({
      category: newMemCat,
      title: newMemTitle,
      content: newMemContent,
      project: newMemProject.trim() || undefined,
      verified_by_user: true,
      importance: 8,
      source: 'manual',
    });
    if (!res.saved) {
      setMemNotice(res.error || 'Could not save memory.');
      return;
    }
    setNewMemTitle('');
    setNewMemContent('');
    setNewMemProject('');
    setMemNotice('Saved & verified in long-term memory.');
    await refreshLocalState();
  };

  const handleExportMemories = async () => {
    const json = await CompanionService.exportMemoriesJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jarvis-memories-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const applyPersonalityPreset = async (presetKey: PersonalityPresetKey) => {
    const next = await CompanionService.saveSettings(PERSONALITY_PRESETS[presetKey].patch);
    setSettings(next);
  };

  const pendingApprovals = useMemo(
    () => timeline.filter((t) => t.kind === 'pending_approval' && t.status === 'pending_approval'),
    [timeline]
  );

  const filteredMemories = useMemo(() => {
    const q = memSearch.trim().toLowerCase();
    return memories.filter((m) => {
      if (memCategoryFilter !== 'all' && m.category !== memCategoryFilter) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.content.toLowerCase().includes(q) ||
        (m.project || '').toLowerCase().includes(q)
      );
    });
  }, [memories, memCategoryFilter, memSearch]);

  const filteredTimeline = useMemo(
    () => (timelineFilter === 'all' ? timeline : timeline.filter((t) => t.kind === timelineFilter)),
    [timeline, timelineFilter]
  );

  return (
    <div className="min-h-[calc(100vh-4rem)] max-w-5xl mx-auto px-3 sm:px-6 py-4 flex flex-col gap-4">
      {/* Compact Top Companion Header */}
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-300 shrink-0">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-semibold tracking-tight text-slate-100">
                {JARVIS_IDENTITY.name}
              </h1>
              <span className="text-[11px] px-2 py-0.5 rounded-full border border-white/10 bg-white/5 text-slate-300">
                {settings.personalityTone} · {settings.personalityStyle}
              </span>
            </div>
            <p className="text-xs text-slate-400 truncate">{JARVIS_IDENTITY.tagline}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => {
              setGatewayInitialTab('reliability');
              setShowGatewayModal(true);
            }}
            data-system-status={systemStatusPill}
            title="Open System Reliability & Local/Cloud Diagnostics"
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold tracking-wide transition ${
              systemStatusPill === 'LOCAL ONLINE'
                ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                : systemStatusPill === 'CLOUD ONLINE'
                ? 'bg-sky-500/15 border-sky-400/40 text-sky-300'
                : systemStatusPill === 'CHECKING'
                ? 'bg-white/5 border-white/15 text-slate-300'
                : systemStatusPill === 'DEGRADED'
                ? 'bg-amber-500/15 border-amber-400/40 text-amber-300'
                : 'bg-rose-500/15 border-rose-400/40 text-rose-300'
            }`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
            <span>{systemStatusPill}</span>
          </button>

          <select
            aria-label="Task Routing Mode"
            value={routeCategory}
            onChange={(e) => {
              const v = e.target.value as 'AUTO' | TaskRouteCategory;
              setRouteCategory(v);
              setPrivateOfflineOnly(v === 'LOCAL');
            }}
            className="text-xs rounded-lg border border-white/10 bg-[#10151d] text-slate-200 px-2 py-1.5"
          >
            <option value="AUTO">Route: Smart Auto</option>
            <option value="FAST">FAST</option>
            <option value="REASONING">REASONING</option>
            <option value="CODING">CODING</option>
            <option value="MULTIMODAL">MULTIMODAL</option>
            <option value="LOCAL">LOCAL (Private)</option>
          </select>

          <select
            aria-label="Active Specialist Agent"
            value={selectedAgent}
            onChange={(e) => setSelectedAgent(e.target.value as BuddyAgentRole | 'auto')}
            className="text-xs rounded-lg border border-white/10 bg-[#10151d] text-slate-200 px-2.5 py-1.5"
          >
            <option value="auto">Agent: Auto Route</option>
            {Object.values(COMPANION_AGENTS).map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              setGatewayInitialTab('providers');
              setShowGatewayModal(true);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#10151d] hover:bg-white/10 px-2.5 py-1.5 text-xs text-slate-200 transition"
          >
            <Zap className="h-3.5 w-3.5 text-amber-300" />
            <span className="hidden sm:inline">Providers</span>
          </button>

          <button
            type="button"
            aria-expanded={showOpenJarvisPanel}
            onClick={() => {
              setShowOpenJarvisPanel((v) => {
                const next = !v;
                if (next) void probeOpenJarvisLocal().then((r) => setOpenJarvisProbe(r));
                return next;
              });
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition cursor-pointer ${
              showOpenJarvisPanel || openJarvisAgent || activeSkills.length > 0
                ? 'border-teal-400/50 bg-teal-500/15 text-teal-200'
                : 'border-white/10 bg-[#10151d] hover:bg-white/10 text-slate-200'
            }`}
          >
            <Terminal className="h-3.5 w-3.5 text-teal-300" />
            <span>OpenJarvis{(openJarvisAgent || activeSkills.length > 0) ? ` (${activeSkills.length + (openJarvisAgent ? 1 : 0)})` : ''}</span>
          </button>

          <button
            type="button"
            aria-expanded={showDiagnostics}
            title="Live Diagnostics (Shortcut: D)"
            onClick={() => setShowDiagnostics((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-mono text-[11px] transition cursor-pointer ${
              showDiagnostics
                ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                : 'border-white/10 bg-[#10151d] hover:bg-white/10 text-slate-300'
            }`}
          >
            <span>Diag (D)</span>
          </button>

          <button
            type="button"
            onClick={() => setShowTimelineDrawer(true)}
            className="relative inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#10151d] hover:bg-white/10 px-2.5 py-1.5 text-xs text-slate-200 transition"
          >
            <Activity className="h-3.5 w-3.5 text-sky-400" />
            <span>Activity</span>
            {pendingApprovals.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-semibold bg-amber-500 text-black">
                {pendingApprovals.length}
              </span>
            )}
          </button>

          <button
            type="button"
            data-testid="buddy-open-universe-btn"
            onClick={() => openUniverseStation('jarvis', onNavigate)}
            title="Inspect JARVIS Core inside 3D Studio (/universe)"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#e2a45b]/35 bg-[#e2a45b]/12 hover:bg-[#e2a45b]/22 px-2.5 py-1.5 text-xs text-[#fae4be] transition cursor-pointer"
          >
            <Compass className="h-3.5 w-3.5 text-[#e2a45b]" />
            <span className="hidden sm:inline">3D Studio</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setStudioTab('memory');
              setShowStudioModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#10151c] hover:bg-white/10 px-2.5 py-1.5 text-xs text-[#f5f3ec] transition"
          >
            <Brain className="h-3.5 w-3.5 text-cyan-400" />
            <span>Memory ({memories.length})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setStudioTab('personality');
              setShowStudioModal(true);
            }}
            aria-label="Open Companion Settings"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#10151d] hover:bg-white/10 px-2.5 py-1.5 text-xs text-slate-200 transition"
          >
            <Settings2 className="h-3.5 w-3.5 text-amber-300" />
            <span className="hidden sm:inline">Settings</span>
          </button>
        </div>
      </header>

      {/* JARVIS views */}
      <nav aria-label="JARVIS views" className="-mx-1 overflow-x-auto">
        <div role="tablist" className="flex items-center gap-1.5 px-1 min-w-max">
          {JARVIS_VIEWS.map((v) => {
            const Icon = v.icon;
            const active = jarvisView === v.id;
            return (
              <button
                key={v.id}
                type="button"
                role="tab"
                id={`jarvis-tab-${v.id}`}
                aria-selected={active}
                aria-controls="jarvis-view-panel"
                onClick={() => setJarvisView(v.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                  active ? 'border-amber-400/60 bg-amber-500/15 text-amber-100' : 'border-white/10 bg-[#10151d] text-slate-300 hover:bg-white/10'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {v.label}
                {v.id === 'memory' && pendingMemoryReviews > 0 && (
                  <span className="ml-0.5 rounded-full bg-amber-500 px-1.5 text-[10px] font-semibold text-black" aria-label={`${pendingMemoryReviews} memories to review`}>
                    {pendingMemoryReviews}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {showOpenJarvisPanel && (
        <section
          aria-label="OpenJarvis Local-First Agents & Skills"
          className="rounded-xl border border-teal-400/25 bg-[#0b1017] p-4 space-y-4 text-xs text-slate-200"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
            <div>
              <h2 className="text-sm font-semibold text-white">OpenJarvis · Personal AI, On Personal Devices</h2>
              <p className="text-[11px] text-slate-400">
                Local-first agent presets, agentskills.io skills, and optional local OpenJarvis runtime bridge ({openJarvisProbe?.reachable ? `Online · ${openJarvisProbe.latencyMs}ms` : 'Local loopback off — cloud Gemini active'}).
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="url"
                value={openJarvisUrlInput}
                onChange={(e) => setOpenJarvisUrlInput(e.target.value)}
                aria-label="OpenJarvis Local Server URL"
                className="rounded-lg border border-white/15 bg-[#10151d] px-2.5 py-1 font-mono text-[11px] text-slate-200 w-44"
              />
              <button
                type="button"
                onClick={() => {
                  setOpenJarvisUrl(openJarvisUrlInput);
                  void probeOpenJarvisLocal().then((r) => setOpenJarvisProbe(r));
                }}
                className="rounded-lg border border-teal-400/40 bg-teal-500/15 px-2.5 py-1 text-[11px] font-medium text-teal-200 hover:bg-teal-500/25 cursor-pointer"
              >
                Test Local
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Built-in Agents (8)</div>
            <div className="flex flex-wrap gap-1.5">
              {OPENJARVIS_AGENTS.map((ag) => {
                const active = openJarvisAgent === ag.id;
                return (
                  <button
                    key={ag.id}
                    type="button"
                    title={`${ag.executionMode}: ${ag.description}`}
                    onClick={() => setOpenJarvisAgent(active ? null : ag.id)}
                    className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] transition cursor-pointer ${
                      active
                        ? 'border-teal-400 bg-teal-500/20 text-teal-100'
                        : 'border-white/10 bg-[#10151d] text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {ag.label} <span className="opacity-60">· {ag.executionMode}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Skills (agentskills.io)</div>
            <div className="flex flex-wrap gap-1.5">
              {OPENJARVIS_SKILLS.map((sk) => {
                const active = activeSkills.includes(sk.id);
                return (
                  <button
                    key={sk.id}
                    type="button"
                    title={`${sk.source}: ${sk.description}`}
                    onClick={() =>
                      setActiveSkills((prev) =>
                        prev.includes(sk.id) ? prev.filter((id) => id !== sk.id) : [...prev, sk.id]
                      )
                    }
                    className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] transition cursor-pointer ${
                      active
                        ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                        : 'border-white/10 bg-[#10151d] text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {sk.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-lg border border-white/10 bg-[#10151d] p-2.5 font-mono text-[11px] text-slate-300 flex flex-wrap items-center justify-between gap-2">
            <span className="truncate">Windows local install: irm https://open-jarvis.github.io/OpenJarvis/install.ps1 | iex</span>
            <button
              type="button"
              onClick={() => navigator.clipboard?.writeText('irm https://open-jarvis.github.io/OpenJarvis/install.ps1 | iex')}
              className="rounded border border-white/15 px-2 py-0.5 text-[10px] hover:bg-white/10 cursor-pointer shrink-0"
            >
              Copy
            </button>
          </div>
        </section>
      )}

      {showDiagnostics && (
        <section
          aria-label="Live JARVIS Voice & Bridge Diagnostics"
          className="rounded-xl border border-amber-400/30 bg-[#0b1017] p-4 space-y-3 text-xs text-slate-200"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
            <div>
              <h2 className="text-sm font-semibold text-white">Live Diagnostics (Shortcut: D)</h2>
              <p className="text-[11px] text-slate-400">
                Voice loop, Claude Code / Local Bridge status, and quick audio self-test.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={runAudioSelfTest}
                className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-[11px] text-amber-200 hover:bg-amber-500/25 cursor-pointer"
              >
                Audio Test (T)
              </button>
              <button
                type="button"
                onClick={cycleBrowserVoice}
                className="rounded-lg border border-white/15 bg-[#10151d] px-2.5 py-1 text-[11px] text-slate-200 hover:bg-white/10 cursor-pointer"
              >
                Cycle Voice (V)
              </button>
            </div>
          </div>

          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px]">
            <div className="rounded-lg border border-white/10 bg-[#10151d] p-2">
              <dt className="text-slate-400">System Status</dt>
              <dd className="text-white font-semibold mt-0.5">{systemStatusPill}</dd>
            </div>
            <div className="rounded-lg border border-white/10 bg-[#10151d] p-2">
              <dt className="text-slate-400">Speech STT</dt>
              <dd className="text-white font-semibold mt-0.5">{voiceCaps.sttSupported ? 'Supported' : 'Unsupported'}</dd>
            </div>
            <div className="rounded-lg border border-white/10 bg-[#10151d] p-2">
              <dt className="text-slate-400">Speech TTS</dt>
              <dd className="text-white font-semibold mt-0.5">{voiceCaps.ttsSupported ? 'Supported' : 'Unsupported'}</dd>
            </div>
            <div className="rounded-lg border border-white/10 bg-[#10151d] p-2">
              <dt className="text-slate-400">Local Bridge</dt>
              <dd className="text-white font-semibold mt-0.5">127.0.0.1:8787</dd>
            </div>
          </dl>

          <p className="text-[11px] text-slate-400 font-mono">
            Keys (outside inputs): <kbd className="px-1 py-0.5 bg-white/10 rounded">Space</kbd> talk ·{' '}
            <kbd className="px-1 py-0.5 bg-white/10 rounded">Esc</kbd> stand down ·{' '}
            <kbd className="px-1 py-0.5 bg-white/10 rounded">V</kbd> voice ·{' '}
            <kbd className="px-1 py-0.5 bg-white/10 rounded">T</kbd> audio test ·{' '}
            <kbd className="px-1 py-0.5 bg-white/10 rounded">D</kbd> diagnostics
            {diagAudioMsg ? ` — ${diagAudioMsg}` : ''}
          </p>
        </section>
      )}

      <div id="jarvis-view-panel" role="tabpanel" aria-labelledby={`jarvis-tab-${jarvisView}`} className="flex flex-col gap-4">
      {jarvisView === 'briefing' && (
        <BriefingView
          onAskJarvis={(m, prompt) => {
            setModeId(m);
            setJarvisView('talk');
            if (prompt) setInput(prompt);
          }}
        />
      )}
      {jarvisView === 'gym' && <GymView />}
      {jarvisView === 'memory' && <MemoryView />}
      {jarvisView === 'weekly' && (
        <WeeklyView
          onAskJarvis={(m, prompt) => {
            setModeId(m);
            setJarvisView('talk');
            if (prompt) setInput(prompt);
          }}
        />
      )}

      {jarvisView === 'talk' && (
      <>
      {/* Central 3D Companion Core */}
      <BuddyCoreScene
        visualState={visualState}
        micLevel={micActive ? micLevel : 0}
        speakingEnergy={speakingActive ? 0.7 : 0}
        onCoreClick={() => {
          if (pendingApprovals.length > 0) setShowTimelineDrawer(true);
          else handleRefreshAwareness();
        }}
      />

      {/* Single Calm Top Contextual Insight (Plus inline pending approval CTA if waiting) */}
      <section className="rounded-xl border border-white/10 bg-[#10151d]/90 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-xs font-medium text-amber-300">
            <span
              className={`h-2 w-2 rounded-full ${
                topInsight.kind === 'critical'
                  ? 'bg-rose-400'
                  : topInsight.kind === 'attention'
                  ? 'bg-amber-400'
                  : 'bg-emerald-400'
              }`}
            />
            <span>{busyText || topInsight.title}</span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5 truncate">{topInsight.detail}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleClearConversation()}
            title="Start a fresh JARVIS chat"
            className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-slate-200 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Chat</span>
          </button>
          <button
            type="button"
            onClick={() => void handleClearConversation()}
            disabled={messages.length === 0 && !streamingReply}
            title="Clear current chat history"
            className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-rose-500/15 hover:border-rose-400/35 hover:text-rose-200 disabled:opacity-40 disabled:pointer-events-none text-slate-300 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear</span>
          </button>
          {pendingApprovals.length > 0 ? (
            <button
              type="button"
              onClick={() => setShowTimelineDrawer(true)}
              className="text-xs px-3 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 hover:bg-amber-500/30"
            >
              Review Approval ({pendingApprovals.length})
            </button>
          ) : (
            <button
              type="button"
              onClick={handleRefreshAwareness}
              className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-slate-200"
            >
              <RefreshCw className="h-3 w-3" />
              <span>Sync Awareness</span>
            </button>
          )}
        </div>
      </section>

      {errorBanner && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200 flex items-center justify-between gap-2">
          <span>{errorBanner}</span>
          <button type="button" onClick={() => setErrorBanner(null)} className="text-rose-300 hover:text-white">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Natural Conversation Panel */}
      <section className="flex-1 min-h-[260px] max-h-[420px] overflow-y-auto rounded-2xl border border-white/10 bg-[#0b0f17]/90 p-4 space-y-3">
        {messages.length === 0 && !streamingReply ? (
          <div className="text-center py-8 px-4 space-y-2">
            <p className="text-sm text-slate-200 font-medium">
              Hey Yashwanth — I'm ready whenever you want to check in.
            </p>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Ask about Pawan Shakti, AgileX PiPER, research papers, GitHub commits, or today's priorities.
            </p>
          </div>
        ) : (
          <>
            {messages.length > 40 && !showAllHistory && (
              <button
                type="button"
                onClick={() => setShowAllHistory(true)}
                className="w-full text-center text-[11px] text-sky-400 hover:underline py-1"
              >
                Load {messages.length - 40} earlier message(s)
              </button>
            )}
            {(showAllHistory ? messages : messages.slice(-40)).map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-amber-500/15 border border-amber-400/25 text-slate-100'
                    : 'bg-white/5 border border-white/10 text-slate-200'
                }`}
              >
                {Array.isArray(m.images) && m.images.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-2">
                    {m.images.map((img, i) => (
                      <img
                        key={`${m.id}-img-${i}`}
                        src={img.dataUrl}
                        alt={img.name || 'Attached image'}
                        className="h-20 w-20 object-cover rounded-lg border border-white/15"
                      />
                    ))}
                  </div>
                )}
                <SafeMarkdown content={m.content} />
                {m.role === 'assistant' && m.provider && (
                  <div className="mt-1.5 flex items-center justify-between gap-3 text-[10px] text-slate-400">
                    <span>
                      {m.provider}
                      {m.modelId ? ` · ${m.modelId}` : ''}
                    </span>
                    {voiceCaps.ttsSupported && (
                      <button
                        type="button"
                        onClick={() => ensureVoiceController().speak(m.content, settings.voiceRate)}
                        className="hover:text-slate-200 inline-flex items-center gap-1"
                        title="Speak this reply"
                      >
                        <Volume2 className="h-3 w-3" /> Speak
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
            ))}
          </>
        )}

        {streamingReply && (
          <div className="flex flex-col items-start">
            <div className="max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed bg-white/5 border border-cyan-400/25 text-slate-100">
              <SafeMarkdown content={streamingReply} />
              <span className="inline-block w-1.5 h-3.5 bg-cyan-400 ml-1 animate-pulse align-middle" />
            </div>
          </div>
        )}

        {/* Inline Approval Cards when an action is waiting */}
        {pendingApprovals.slice(0, 2).map((item) => (
          <div
            key={item.id}
            className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-3 flex flex-wrap items-center justify-between gap-2"
          >
            <div className="min-w-0">
              <div className="text-xs font-semibold text-amber-200">{item.title}</div>
              <div className="text-xs text-slate-300">{item.summary}</div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleApproveTimeline(item)}
                className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs hover:bg-emerald-500/30"
              >
                Approve & Execute
              </button>
              <button
                type="button"
                onClick={() => handleRejectTimeline(item)}
                className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-slate-300 text-xs hover:bg-white/10"
              >
                Dismiss
              </button>
            </div>
          </div>
        ))}

        <div ref={chatEndRef} />
      </section>

      {/* Quick-Action Shortcuts + Input + Explicit Voice Controls */}
      <div className="space-y-2.5">
        {/* Conversation modes: each picks a specialist and a reasoning protocol */}
        <div role="radiogroup" aria-label="Conversation mode" className="flex flex-wrap items-center gap-1.5">
          {JARVIS_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={modeId === m.id}
              title={m.hint}
              onClick={() => {
                if (m.id === 'train') {
                  setJarvisView('gym');
                  return;
                }
                setModeId(m.id);
              }}
              className={`text-xs px-3 py-1 rounded-full border transition cursor-pointer ${
                modeId === m.id
                  ? 'border-amber-400/60 bg-amber-500/15 text-amber-100'
                  : 'border-white/10 bg-[#10151d] hover:bg-white/10 text-slate-300'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
        {modeId !== 'talk' && (
          <p className="text-[11px] text-slate-400">
            {getJarvisMode(modeId).hint}
            {getJarvisMode(modeId).agent && ` · ${COMPANION_AGENTS[getJarvisMode(modeId).agent!].name}`}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            {
              label: 'Plan My Day',
              run: true,
              prompt: 'Look at my open and overdue tasks right now and give me a crisp plan for today: 1 main objective, top 3 concrete actions, and a suggested focus block.',
            },
            {
              label: 'Break Down Task',
              run: false,
              prompt: 'Break down this task into concrete 30-minute engineering steps with acceptance criteria: ',
            },
            {
              label: '+ Add Task',
              run: false,
              prompt: 'Create a task to ',
            },
            {
              label: 'PAWAN SHAKTI Next Step',
              run: true,
              prompt: 'Based on my PAWAN SHAKTI project baseline and open tasks, what is the highest-leverage engineering step I should execute next?',
            },
            {
              label: 'Debug / Code',
              run: false,
              prompt: 'Help me debug and fix this technical issue (give root cause + exact code): ',
            },
            {
              label: 'Draft Email / Update',
              run: false,
              prompt: 'Draft a concise, professional message for: ',
            },
          ].map((q) => (
            <button
              key={q.label}
              type="button"
              onClick={() => (q.run ? handleSend(q.prompt) : setInput(q.prompt))}
              className="text-xs px-3 py-1 rounded-full border border-white/10 bg-[#10151d] hover:bg-white/10 text-slate-300 transition cursor-pointer"
            >
              {q.label}
            </button>
          ))}
          <button
            type="button"
            onClick={handleCreateHandover}
            className="inline-flex items-center gap-1 text-xs px-3 py-1 rounded-full border border-amber-400/25 bg-amber-500/10 hover:bg-amber-500/20 text-amber-200 transition cursor-pointer"
          >
            <FileText className="h-3 w-3" />
            <span>Handover Doc</span>
          </button>
        </div>

        {attachedImages.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {attachedImages.map((img, i) => (
              <div
                key={`att-${i}`}
                className="relative inline-flex items-center gap-2 rounded-xl border border-amber-400/35 bg-[#10151d] p-1.5 pr-7 text-[11px] text-slate-200"
              >
                <img src={img.dataUrl} alt={img.name} className="h-9 w-9 object-cover rounded-lg" />
                <span className="max-w-[120px] truncate">{img.name}</span>
                <button
                  type="button"
                  aria-label="Remove attached image"
                  onClick={() => setAttachedImages((prev) => prev.filter((_, idx) => idx !== i))}
                  className="absolute right-1.5 top-1.5 p-0.5 rounded-full bg-white/10 hover:bg-white/20 text-slate-300"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="flex items-center gap-2 rounded-2xl border border-white/15 bg-[#10151d] px-3 py-2 focus-within:border-amber-400/50"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files) void handleAttachImages(e.target.files);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Attach image for vision analysis"
            title="Attach screenshot or image (auto-routes MULTIMODAL)"
            className="p-2 rounded-xl border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 transition shrink-0"
          >
            <ImagePlus className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={toggleMic}
            disabled={!voiceCaps.sttSupported}
            aria-label={micActive ? 'Stop microphone listening' : 'Start microphone listening'}
            title={
              !voiceCaps.sttSupported
                ? 'Speech input unavailable in this browser'
                : micActive
                ? 'Listening — click to stop microphone'
                : 'Mic off — click to speak'
            }
            className={`p-2 rounded-xl border transition shrink-0 ${
              micActive
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300 animate-pulse'
                : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10 disabled:opacity-40'
            }`}
          >
            {micActive ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onPaste={(e) => {
              const items = Array.from(e.clipboardData?.items || []);
              const imgFiles = items
                .filter((it) => it.type.startsWith('image/'))
                .map((it) => it.getAsFile())
                .filter(Boolean) as File[];
              if (imgFiles.length > 0) void handleAttachImages(imgFiles);
            }}
            aria-label="Message JARVIS"
            placeholder={
              micActive
                ? 'Listening... speak naturally'
                : modeId === 'talk'
                ? 'Talk to JARVIS (or paste/attach screenshot)...'
                : getJarvisMode(modeId).placeholder
            }
            className="flex-1 bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none min-w-0"
          />

          <button
            type="button"
            onClick={async () => {
              if (speakingActive) {
                voiceRef.current?.stopSpeaking();
              } else {
                const next = await CompanionService.saveSettings({
                  voiceEnabled: !settings.voiceEnabled,
                  autoSpeakReplies: !settings.voiceEnabled,
                });
                setSettings(next);
              }
            }}
            aria-label={settings.voiceEnabled ? 'Disable spoken replies' : 'Enable spoken replies'}
            title={speakingActive ? 'Stop speaking' : settings.voiceEnabled ? 'Auto-speak ON' : 'Auto-speak OFF'}
            className={`p-2 rounded-xl border transition shrink-0 ${
              speakingActive || settings.voiceEnabled
                ? 'bg-sky-500/15 border-sky-400/40 text-sky-300'
                : 'bg-white/5 border-white/10 text-slate-400 hover:text-slate-200'
            }`}
          >
            {speakingActive || settings.voiceEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>

          {visualState === 'thinking' ? (
            <button
              type="button"
              onClick={handleStopStream}
              aria-label="Stop generating"
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/85 hover:bg-rose-500 text-white font-semibold text-xs px-3 py-2 transition shrink-0"
            >
              <Square className="h-3 w-3" />
              <span className="hidden sm:inline">Stop</span>
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim() && attachedImages.length === 0}
              aria-label="Send message to JARVIS"
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-black font-semibold text-xs px-3.5 py-2 transition shrink-0"
            >
              <Send className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Send</span>
            </button>
          )}
        </form>
      </div>
      </>
      )}
      </div>

      {/* ===================================================================== */}
      {/* PROGRESSIVE DISCLOSURE 1: ACTIVITY TIMELINE DRAWER                     */}
      {/* ===================================================================== */}
      {showTimelineDrawer && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex justify-end">
          <div className="w-full max-w-lg bg-[#0d121a] border-l border-white/10 h-full flex flex-col p-4 gap-3 overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">Companion Activity Timeline</h2>
                <p className="text-[11px] text-slate-400">
                  Observed facts, inferences, recommendations, approvals & executed work kept strictly separate.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close Timeline"
                onClick={() => setShowTimelineDrawer(false)}
                className="p-1.5 rounded-lg border border-white/10 text-slate-300 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {(['all', 'live_observation', 'recommendation', 'pending_approval', 'executed_action', 'learned_memory', 'error'] as const).map(
                (k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setTimelineFilter(k)}
                    className={`text-[11px] px-2.5 py-1 rounded-full border whitespace-nowrap ${
                      timelineFilter === k
                        ? 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                        : 'bg-white/5 border-white/10 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {k === 'all' ? 'All' : KIND_BADGE[k].label}
                  </button>
                )
              )}
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
              {filteredTimeline.length === 0 ? (
                <div className="text-center text-xs text-slate-400 py-10">No timeline entries recorded yet.</div>
              ) : (
                filteredTimeline.map((item) => {
                  const badge = KIND_BADGE[item.kind] || KIND_BADGE.historical_info;
                  return (
                    <div key={item.id} className="rounded-xl border border-white/10 bg-[#121923] p-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-[10px] px-2 py-0.5 rounded-full border ${badge.cls}`}>{badge.label}</span>
                        <span className="text-[10px] text-slate-500">
                          {item.source} · {new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <div className="text-xs font-medium text-slate-100">{item.title}</div>
                      <div className="text-xs text-slate-400">{item.summary}</div>
                      {item.status === 'pending_approval' && (
                        <div className="pt-1 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleApproveTimeline(item)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs"
                          >
                            Approve & Execute
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRejectTimeline(item)}
                            className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-slate-300 text-xs"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                      {item.action_url && (
                        <a
                          href={item.action_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-block text-[11px] text-sky-400 hover:underline pt-0.5"
                        >
                          Open verified link
                        </a>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* PROGRESSIVE DISCLOSURE 2: COMPANION SETTINGS / MEMORY / AWARENESS     */}
      {/* ===================================================================== */}
      {showStudioModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
          <div className="w-full max-w-3xl max-h-[88vh] rounded-2xl border border-white/15 bg-[#0d121a] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Bot className="h-4 w-4 text-amber-300" />
                <h2 className="text-sm font-semibold text-slate-100">JARVIS Companion Studio</h2>
              </div>
              <button
                type="button"
                aria-label="Close Companion Studio"
                onClick={() => setShowStudioModal(false)}
                className="p-1.5 rounded-lg border border-white/10 text-slate-300 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-1 px-4 py-2 border-b border-white/10 overflow-x-auto bg-black/20">
              {(
                [
                  { id: 'personality', label: 'Personality & Voice' },
                  { id: 'memory', label: `Memory (${memories.length})` },
                  { id: 'awareness', label: 'Awareness & Credentials' },
                  { id: 'schedule', label: 'Proactive & Quiet Hours' },
                  { id: 'security', label: 'Agents, Routing & Guardrails' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStudioTab(tab.id)}
                  className={`text-xs px-3 py-1.5 rounded-lg border whitespace-nowrap ${
                    studioTab === tab.id
                      ? 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs text-slate-200">
              {studioTab === 'personality' && (
                <div className="space-y-4">
                  <div>
                    <div className="text-slate-300 font-medium mb-2">Personality Presets</div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {(Object.keys(PERSONALITY_PRESETS) as PersonalityPresetKey[]).map((key) => {
                        const preset = PERSONALITY_PRESETS[key];
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => applyPersonalityPreset(key)}
                            className="text-left rounded-xl border border-white/10 bg-[#121923] hover:border-amber-400/40 p-3 space-y-1"
                          >
                            <div className="font-semibold text-slate-100">{preset.label}</div>
                            <div className="text-[11px] text-slate-400">{preset.description}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-slate-400">Tone</span>
                      <select
                        value={settings.personalityTone}
                        onChange={async (e) =>
                          setSettings(await CompanionService.saveSettings({ personalityTone: e.target.value as any }))
                        }
                        className="w-full rounded-lg border border-white/10 bg-[#121923] px-3 py-2"
                      >
                        <option value="friendly">Friendly (Default)</option>
                        <option value="professional">Professional</option>
                        <option value="technical">Technical Partner</option>
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-slate-400">Reply Style</span>
                      <select
                        value={settings.personalityStyle}
                        onChange={async (e) =>
                          setSettings(await CompanionService.saveSettings({ personalityStyle: e.target.value as any }))
                        }
                        className="w-full rounded-lg border border-white/10 bg-[#121923] px-3 py-2"
                      >
                        <option value="concise">Concise (Default)</option>
                        <option value="detailed">Detailed</option>
                      </select>
                    </label>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-[#121923] p-3 space-y-2">
                    <div className="font-medium text-slate-100">Visual State Preview (8 Core States)</div>
                    <div className="flex flex-wrap gap-1.5">
                      {(Object.keys(BUDDY_VISUAL_STATES) as BuddyVisualState[]).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setVisualState(st)}
                          className={`px-2.5 py-1 rounded-full border text-[11px] ${
                            visualState === st
                              ? 'bg-white/15 border-amber-400/50 text-white'
                              : 'border-white/10 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {BUDDY_VISUAL_STATES[st].label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {studioTab === 'memory' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <input
                      type="text"
                      value={memSearch}
                      onChange={(e) => setMemSearch(e.target.value)}
                      placeholder="Search memories..."
                      className="flex-1 min-w-[180px] rounded-lg border border-white/10 bg-[#121923] px-3 py-1.5 text-slate-100"
                    />
                    <select
                      value={memCategoryFilter}
                      onChange={(e) => setMemCategoryFilter(e.target.value as any)}
                      className="rounded-lg border border-white/10 bg-[#121923] px-2.5 py-1.5"
                    >
                      <option value="all">All 10 Categories</option>
                      {COMPANION_MEMORY_CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleExportMemories}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 hover:bg-white/10"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Export JSON</span>
                    </button>
                  </div>

                  <form onSubmit={handleSaveManualMemory} className="rounded-xl border border-white/10 bg-[#121923] p-3 space-y-2">
                    <div className="font-medium text-slate-100 flex items-center gap-1.5">
                      <Plus className="h-3.5 w-3.5 text-amber-300" />
                      <span>Add Long-Term Memory (Secret-Protected)</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <select
                        value={newMemCat}
                        onChange={(e) => setNewMemCat(e.target.value as CompanionMemoryCategory)}
                        className="rounded-lg border border-white/10 bg-[#0b0f17] px-2.5 py-1.5"
                      >
                        {COMPANION_MEMORY_CATEGORIES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        required
                        value={newMemTitle}
                        onChange={(e) => setNewMemTitle(e.target.value)}
                        placeholder="Short memory title..."
                        className="rounded-lg border border-white/10 bg-[#0b0f17] px-2.5 py-1.5"
                      />
                      <input
                        type="text"
                        value={newMemProject}
                        onChange={(e) => setNewMemProject(e.target.value)}
                        placeholder="Project tag (optional)"
                        className="rounded-lg border border-white/10 bg-[#0b0f17] px-2.5 py-1.5"
                      />
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        required
                        value={newMemContent}
                        onChange={(e) => setNewMemContent(e.target.value)}
                        placeholder="Fact, preference, architecture choice, or milestone (never enter passwords or API keys)"
                        className="flex-1 rounded-lg border border-white/10 bg-[#0b0f17] px-2.5 py-1.5"
                      />
                      <button
                        type="submit"
                        className="px-3 py-1.5 rounded-lg bg-amber-500 text-black font-semibold hover:bg-amber-400"
                      >
                        Save
                      </button>
                    </div>
                    {memNotice && <div className="text-[11px] text-amber-300">{memNotice}</div>}
                  </form>

                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {filteredMemories.map((m) => (
                      <div key={m.id} className="rounded-xl border border-white/10 bg-[#121923] p-3 flex justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 text-[10px]">
                              {m.category}
                            </span>
                            {m.project && (
                              <span className="px-2 py-0.5 rounded-full bg-white/5 text-slate-300 text-[10px]">
                                {m.project}
                              </span>
                            )}
                            <span className="text-[10px] text-slate-500">
                              {m.durability === 'temporary' ? 'Temp' : 'Long-term'} · Imp {m.importance}/10
                            </span>
                            {m.verified_by_user && <span className="text-[10px] text-emerald-400">✓ Verified</span>}
                          </div>
                          <div className="font-medium text-slate-100">{m.title}</div>
                          <div className="text-slate-400">{m.content}</div>
                        </div>
                        <div className="flex items-start gap-1 shrink-0">
                          {!m.verified_by_user && (
                            <button
                              type="button"
                              onClick={async () => {
                                await CompanionService.saveMemory({ ...m, verified_by_user: true });
                                await refreshLocalState();
                              }}
                              title="Verify memory"
                              className="p-1.5 rounded-lg border border-white/10 text-emerald-300 hover:bg-emerald-500/15"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={async () => {
                              await CompanionService.deleteMemory(m.id);
                              await refreshLocalState();
                            }}
                            title="Delete memory"
                            className="p-1.5 rounded-lg border border-white/10 text-rose-300 hover:bg-rose-500/15"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {studioTab === 'awareness' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="text-slate-300">
                      Connected platform monitors (strictly truthful status — unconfigured sources never claim live telemetry).
                    </div>
                    <button
                      type="button"
                      onClick={handleRefreshAwareness}
                      className="inline-flex items-center gap-1 rounded-lg bg-amber-500/20 border border-amber-400/40 px-2.5 py-1 text-amber-200"
                    >
                      <RefreshCw className="h-3 w-3" /> Poll Now
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {awarenessSources.map((src) => (
                      <div key={src.id} className="rounded-xl border border-white/10 bg-[#121923] p-3 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-100">{src.id}</span>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full border ${
                              src.status === 'connected'
                                ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                                : src.status === 'degraded' || src.status === 'error'
                                ? 'bg-rose-500/15 border-rose-400/30 text-rose-300'
                                : 'bg-white/5 border-white/10 text-slate-400'
                            }`}
                          >
                            {src.status}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400">{src.latest_summary || 'Awaiting configuration'}</div>
                      </div>
                    ))}
                  </div>

                  {credentials.length > 0 && (
                    <div className="rounded-xl border border-white/10 bg-[#121923] p-3 space-y-2">
                      <div className="font-semibold text-slate-100">Missing vs Configured Integration Secrets</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {credentials.map((c) => (
                          <div key={c.id} className="flex items-center justify-between gap-2 text-[11px] py-1 border-b border-white/5">
                            <span className="text-slate-300 truncate">{c.label}</span>
                            <span className={c.configured ? 'text-emerald-400' : 'text-amber-300'}>
                              {c.configured ? 'Configured' : c.envVar}
                            </span>
                          </div>
                        ))}
                      </div>
                      {onNavigate && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowStudioModal(false);
                            onNavigate('integrations');
                          }}
                          className="text-[11px] text-sky-400 hover:underline"
                        >
                          Manage OAuth connections in Integrations & Sync
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {studioTab === 'schedule' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="rounded-xl border border-white/10 bg-[#121923] p-3 flex items-center justify-between">
                      <span>Proactive companion alerts</span>
                      <input
                        type="checkbox"
                        checked={settings.proactiveEnabled}
                        onChange={async (e) =>
                          setSettings(await CompanionService.saveSettings({ proactiveEnabled: e.target.checked }))
                        }
                      />
                    </label>
                    <label className="rounded-xl border border-white/10 bg-[#121923] p-3 flex items-center justify-between">
                      <span>Respect Quiet Hours (IST)</span>
                      <input
                        type="checkbox"
                        checked={settings.quietHoursEnabled}
                        onChange={async (e) =>
                          setSettings(await CompanionService.saveSettings({ quietHoursEnabled: e.target.checked }))
                        }
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400 flex items-center gap-1">
                        <Clock className="h-3 w-3" /> Morning Briefing Time
                      </span>
                      <input
                        type="time"
                        value={settings.morningBriefingTime}
                        onChange={async (e) =>
                          setSettings(await CompanionService.saveSettings({ morningBriefingTime: e.target.value }))
                        }
                        className="w-full rounded-lg border border-white/10 bg-[#121923] px-3 py-1.5"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400 flex items-center gap-1">
                        <Clock className="h-3 w-3" /> Evening Wrap-Up Time
                      </span>
                      <input
                        type="time"
                        value={settings.eveningBriefingTime}
                        onChange={async (e) =>
                          setSettings(await CompanionService.saveSettings({ eveningBriefingTime: e.target.value }))
                        }
                        className="w-full rounded-lg border border-white/10 bg-[#121923] px-3 py-1.5"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400">Quiet Hours Start</span>
                      <input
                        type="time"
                        value={settings.quietHoursStart}
                        onChange={async (e) =>
                          setSettings(await CompanionService.saveSettings({ quietHoursStart: e.target.value }))
                        }
                        className="w-full rounded-lg border border-white/10 bg-[#121923] px-3 py-1.5"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400">Quiet Hours End</span>
                      <input
                        type="time"
                        value={settings.quietHoursEnd}
                        onChange={async (e) =>
                          setSettings(await CompanionService.saveSettings({ quietHoursEnd: e.target.value }))
                        }
                        className="w-full rounded-lg border border-white/10 bg-[#121923] px-3 py-1.5"
                      />
                    </label>
                  </div>
                </div>
              )}

              {studioTab === 'security' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="space-y-1">
                      <span className="text-slate-400">Preferred AI Provider</span>
                      <select
                        value={settings.preferredProvider}
                        onChange={async (e) =>
                          setSettings(await CompanionService.saveSettings({ preferredProvider: e.target.value as any }))
                        }
                        className="w-full rounded-lg border border-white/10 bg-[#121923] px-3 py-2"
                      >
                        <option value="auto">Auto Route (Configured & Healthy Fastest)</option>
                        <option value="gemini">Google Gemini</option>
                        <option value="openrouter">OpenRouter</option>
                        <option value="openai">OpenAI</option>
                        <option value="anthropic">Anthropic Claude</option>
                        <option value="huggingface">Hugging Face</option>
                        <option value="ollama">Ollama Local</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400">Routing Cost / Depth Strategy</span>
                      <select
                        value={settings.costBudget}
                        onChange={async (e) =>
                          setSettings(await CompanionService.saveSettings({ costBudget: e.target.value as any }))
                        }
                        className="w-full rounded-lg border border-white/10 bg-[#121923] px-3 py-2"
                      >
                        <option value="low">Low Cost / Fast Flash</option>
                        <option value="balanced">Balanced (Default)</option>
                        <option value="best">Best Reasoning Depth</option>
                      </select>
                    </label>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-[#121923] p-3 space-y-2">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-100">
                      <Shield className="h-3.5 w-3.5 text-emerald-400" />
                      <span>3-Tier Execution Guardrails & Privacy</span>
                    </div>
                    <ul className="space-y-1 text-slate-300 list-disc pl-4">
                      <li>Tier 1 (Automatic): summaries, diagnostics, memory extraction (secret-scrubbed), handover notes.</li>
                      <li>Tier 2 (Approval Required): task creation/updates, calendar events, external alerts, GitHub issues.</li>
                      <li>Tier 3 (Strictly Restricted): destructive table wipes, billing transfers, secret/RLS changes.</li>
                      <li>External emails, web articles, and repo data are sandboxed inside `&lt;untrusted_external_data&gt;`.</li>
                    </ul>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <label className="rounded-xl border border-white/10 bg-[#121923] p-3 flex items-center justify-between">
                      <span>Auto-extract non-secret memories from chats</span>
                      <input
                        type="checkbox"
                        checked={settings.autoExtractMemories}
                        onChange={async (e) =>
                          setSettings(await CompanionService.saveSettings({ autoExtractMemories: e.target.checked }))
                        }
                      />
                    </label>
                    <label className="rounded-xl border border-white/10 bg-[#121923] p-3 flex items-center justify-between">
                      <span>Allow contact memories when explicitly shared</span>
                      <input
                        type="checkbox"
                        checked={settings.allowExternalContactsMemory}
                        onChange={async (e) =>
                          setSettings(
                            await CompanionService.saveSettings({ allowExternalContactsMemory: e.target.checked })
                          )
                        }
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleExportTranscript}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#121923] hover:bg-white/10 px-3 py-1.5 text-slate-200"
                    >
                      <Download className="h-3.5 w-3.5 text-sky-400" /> Export Transcript (.md)
                    </button>
                    <button
                      type="button"
                      onClick={handleClearConversation}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/25 bg-rose-500/10 hover:bg-rose-500/20 px-3 py-1.5 text-rose-200"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Clear Conversation History
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ProviderGatewayModal
        isOpen={showGatewayModal}
        onClose={() => setShowGatewayModal(false)}
        initialTab={gatewayInitialTab}
        onStatusRefresh={() => {
          refreshSystemStatusPill().catch(() => {});
        }}
      />
    </div>
  );
};
