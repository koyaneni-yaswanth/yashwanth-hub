import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Sparkles,
  Bot,
  Send,
  CheckCircle,
  FileText,
  Calendar,
  Wind,
  Wrench,
  Cpu,
  Columns3,
  Zap,
  Check,
  X,
  ShieldCheck,
  Plus,
  History,
  Trash2,
  FolderGit2,
  AlertTriangle,
  Database,
  SlidersHorizontal,
  KeyRound,
  Square,
  Lock,
  ImagePlus,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { db } from '../db';
import type {
  Area,
  AIMode,
  AIProvider,
  AIComparisonResult,
  AIConversation,
  AIChatMessage,
  AIProposedAction,
} from '../types';
import { generateId } from '../lib/utils';
import { SUPPORTED_MODELS, normaliseModelId } from '../services/ai/aiModels';
import { AIGateway } from '../services/ai/aiGateway';
import { LocalAgentClient } from '../services/ai/localAgentClient';
import type { TaskRouteCategory } from '../lib/modelRouter5';
import { ProviderGatewayModal } from '../components/buddy/ProviderGatewayModal';
import { SafeMarkdown } from '../components/common/SafeMarkdown';
import { prepareImageFile, type PreparedImageAttachment } from '../lib/imageUpload';
import { buildExecutiveDailyBriefing, type ExecutiveBriefingReport } from '../services/ai/executiveBriefing';
import type { ProviderHealthReport } from '../../api/_lib/aiProviderAdapters';
import { beginAiThinking, endAiThinking } from '../lib/aiActivity';
import { VoiceCompanionController, getVoiceCapabilities } from '../services/voiceCompanionService';
import { getSupabaseClient } from '../lib/supabase';
import { toast } from '../lib/toast';
import { guardActionExecution } from '../services/selfHealingService';
import { SemanticMemoryService } from '../services/semanticMemoryService';
import { EXTRA_CLOUD_UPDATE_EVENT, listenExtraBroadcasts } from '../services/sync/extraCloudSync';
import { Badge } from '../components/common/Badge';
import type { AIToolSpec } from '../../api/_lib/aiTools';

interface AIAssistantPageProps {
  currentArea: string;
  areas: Area[];
  onNavigate: (tab: any) => void;
}

export type ModularAgent =
  | 'orchestrator'
  | 'planning'
  | 'research'
  | 'execution'
  | 'startup_advisor'
  | 'robotics'
  | 'productivity';

const MODULAR_AGENTS: {
  id: ModularAgent;
  name: string;
  role: string;
  icon: React.ElementType;
  badge: string;
}[] = [
  { id: 'orchestrator', name: 'Chief of Staff', role: 'Workspace Orchestrator', icon: Sparkles, badge: 'Lead' },
  { id: 'planning', name: 'Planning Agent', role: 'Daily Focus & Milestones', icon: Calendar, badge: 'Strategy' },
  { id: 'startup_advisor', name: 'Startup Advisor', role: 'PAWAN SHAKTI TRL & V3F', icon: Wind, badge: 'Founder' },
  { id: 'robotics', name: 'Robotics Assistant', role: 'PiPER, Swarm & AWR2944', icon: Bot, badge: 'Hardware' },
  { id: 'research', name: 'Deep Research', role: 'Specs, Papers & Notes', icon: FileText, badge: 'Research' },
  { id: 'execution', name: 'Execution Agent', role: 'Tasks & Automations', icon: Zap, badge: 'Ops' },
  { id: 'productivity', name: 'Routine Coach', role: 'Deep Work & Recovery', icon: CheckCircle, badge: 'Health' },
];

const QUICK_CHIEF_PROMPTS = [
  'What is the status and what is blocking Small Wind Turbine TRL 6 Prototype Demonstration?',
  'Plan a day for the segregation of the tasks',
  'What is blocking Pawan Shakti?',
  'Prepare my weekly robotics progress report.',
  'Find my last decision about the PiPER setup.',
  'Create a task to test the generator tomorrow.',
  'Summarise my unfinished work.',
];

export const AIAssistantPage: React.FC<AIAssistantPageProps> = ({
  currentArea: _currentArea,
  areas: _areas,
  onNavigate: _onNavigate,
}) => {
  const aiLogs = useLiveQuery(() => db.ai_logs.toArray(), []) || [];
  const projects = useLiveQuery(() => db.projects.toArray(), []) || [];
  const conversations = useLiveQuery(
    () => db.ai_conversations.orderBy('updated_at').reverse().toArray(),
    []
  ) || [];

  const [selectedAgent, setSelectedAgent] = useState<ModularAgent>('orchestrator');
  const [selectedProvider, setSelectedProvider] = useState<AIProvider>(() => {
    return (localStorage.getItem('yash_ai_provider') as AIProvider) || 'auto';
  });
  const [selectedModelId, setSelectedModelId] = useState<string>(() => {
    return normaliseModelId(localStorage.getItem('yash_ai_model'));
  });
  const [healthReports, setHealthReports] = useState<ProviderHealthReport[]>([]);
  const [recommendedProviderNote, setRecommendedProviderNote] = useState<string>('');
  const [isCheckingProviders, setIsCheckingProviders] = useState(false);
  const [isGeneratingBriefing, setIsGeneratingBriefing] = useState(false);
  const [lastBriefing, setLastBriefing] = useState<ExecutiveBriefingReport | null>(null);
  const [briefingChannel, setBriefingChannel] = useState<'webhook' | 'telegram' | 'discord' | 'all'>('webhook');
  const [isDispatchingBriefing, setIsDispatchingBriefing] = useState(false);
  const [selectedMode, setSelectedMode] = useState<AIMode>('personal');
  const [selectedProjectId, setSelectedProjectId] = useState<string>(() => {
    return localStorage.getItem('yash_ai_project_scope') || '';
  });
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AIChatMessage[]>([]);

  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [isToolsOpen, setIsToolsOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isOptionsOpen, setIsOptionsOpen] = useState(false);
  const [isCompareMode, setIsCompareMode] = useState(false);
  const [isGatewayModalOpen, setIsGatewayModalOpen] = useState(false);
  const [routeCategory, setRouteCategory] = useState<'auto' | TaskRouteCategory>(() => {
    return (localStorage.getItem('yash_ai_route_category') as 'auto' | TaskRouteCategory) || 'auto';
  });
  const [privateOfflineOnly, setPrivateOfflineOnly] = useState<boolean>(() => {
    return localStorage.getItem('yash_ai_private_offline') === 'true';
  });
  const [localRuntimeOnline, setLocalRuntimeOnline] = useState(false);
  const [attachedImages, setAttachedImages] = useState<PreparedImageAttachment[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [discoveredTools, setDiscoveredTools] = useState<AIToolSpec[]>([]);
  const [configuredProviders, setConfiguredProviders] = useState<Record<string, boolean>>({});
  const [toolSource, setToolSource] = useState<'server' | 'local_manifest'>('local_manifest');

  const [inputMessage, setInputMessage] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [comparePrompt, setComparePrompt] = useState('');
  const [comparisonResults, setComparisonResults] = useState<AIComparisonResult[]>([]);
  const [isComparing, setIsComparing] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const streamAbortRef = useRef<AbortController | null>(null);

  // ── Voice companion ──────────────────────────────────────────────────────
  const [micActive, setMicActive] = useState(false);
  const [speakingActive, setSpeakingActive] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const voiceRef = useRef<VoiceCompanionController | null>(null);
  const voiceCaps = useMemo(() => getVoiceCapabilities(), []);

  const ensureVoiceController = useCallback((): VoiceCompanionController => {
    if (!voiceRef.current) {
      voiceRef.current = new VoiceCompanionController({
        onInterimTranscript: (text: string) => {
          if (text.trim()) setInputMessage(text);
        },
        onFinalTranscript: (text: string) => {
          const clean = text.trim();
          if (clean) {
            setInputMessage((prev) => {
              if (!prev.trim() || clean.toLowerCase().startsWith(prev.trim().toLowerCase())) {
                return clean;
              }
              return `${prev.trim()} ${clean}`;
            });
          }
        },
        onSpeakingChange: (speaking: boolean) => setSpeakingActive(speaking),
        onListeningChange: (listening: boolean) => setMicActive(listening),
      });
    }
    return voiceRef.current;
  }, []);

  const toggleMic = useCallback(() => {
    const vc = ensureVoiceController();
    if (micActive) {
      vc.stopListening();
    } else {
      vc.startListening();
    }
  }, [micActive, ensureVoiceController]);

  // Cleanup voice on unmount
  useEffect(() => {
    return () => { voiceRef.current?.dispose(); };
  }, []);

  const refreshGatewayAndLocalStatus = () => {
    AIGateway.discoverTools().then((res) => {
      setDiscoveredTools(res.tools);
      setConfiguredProviders(res.configuredProviders);
      setToolSource(res.source);
    });
    LocalAgentClient.probeHealth()
      .then((res) => setLocalRuntimeOnline(Boolean(res.online)))
      .catch(() => {});
  };

  // Discover tools & consume optional cross-page navigation prefill (e.g. from Projects Workspace)
  useEffect(() => {
    refreshGatewayAndLocalStatus();

    const prefillScope = localStorage.getItem('yash_ai_project_scope');
    const prefillPrompt = localStorage.getItem('yash_ai_prefill_prompt');
    if (prefillScope) {
      setSelectedProjectId(prefillScope);
      localStorage.removeItem('yash_ai_project_scope');
    }
    if (prefillPrompt) {
      setInputMessage(prefillPrompt);
      localStorage.removeItem('yash_ai_prefill_prompt');
    }
  }, []);

  // Load most recent conversation if one exists and none selected yet
  useEffect(() => {
    if (!activeConversationId && conversations.length > 0 && messages.length === 0) {
      const latest = conversations[0];
      setActiveConversationId(latest.id);
      setMessages(latest.messages || []);
      if (latest.project_id) setSelectedProjectId(latest.project_id);
    }
  }, [conversations, activeConversationId, messages.length]);

  // Live sync refresh across mobile & desktop tabs when active conversation updates remotely
  useEffect(() => {
    const syncActiveConv = async () => {
      if (!activeConversationId) return;
      const latest = await db.ai_conversations.get(activeConversationId);
      if (latest && Array.isArray(latest.messages) && latest.messages.length > messages.length) {
        setMessages(latest.messages);
      }
    };
    const onCloudUpdate = (ev: Event) => {
      const detail = (ev as CustomEvent<{ kind?: string }>)?.detail;
      if (!detail?.kind || detail.kind === 'ai_conversations') void syncActiveConv();
    };
    window.addEventListener(EXTRA_CLOUD_UPDATE_EVENT, onCloudUpdate);
    const unsubBroadcast = listenExtraBroadcasts((d) => {
      if (d.kind === 'ai_conversations') void syncActiveConv();
    });
    return () => {
      window.removeEventListener(EXTRA_CLOUD_UPDATE_EVENT, onCloudUpdate);
      unsubBroadcast();
    };
  }, [activeConversationId, messages.length]);

  useEffect(() => {
    if (messages.length === 0) return;
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const totalTokensLogged = aiLogs.reduce((s, l) => s + l.tokensInput + l.tokensOutput, 0);
  const totalCostLogged = aiLogs.reduce((s, l) => s + l.estimatedCostUSD, 0);

  const handleStartNewConversation = () => {
    setActiveConversationId(null);
    setMessages([]);
  };

  const handleSelectConversation = (conv: AIConversation) => {
    setActiveConversationId(conv.id);
    setMessages(conv.messages || []);
    setSelectedProjectId(conv.project_id || '');
  };

  const handleDeleteConversation = async (id: string) => {
    await db.ai_conversations.delete(id);
    if (activeConversationId === id) {
      setActiveConversationId(null);
      setMessages([]);
    }
  };

  const persistMessages = async (
    nextMessages: AIChatMessage[],
    convId: string,
    titleSeed: string,
    addedTokens: number,
    addedCost: number
  ) => {
    const existing = await db.ai_conversations.get(convId);
    const conv: AIConversation = {
      id: convId,
      title: existing?.title || titleSeed.slice(0, 56),
      agent_id: selectedAgent,
      mode: 'personal',
      project_id: selectedProjectId || undefined,
      messages: nextMessages,
      total_tokens: (existing?.total_tokens || 0) + addedTokens,
      total_cost_usd: (existing?.total_cost_usd || 0) + addedCost,
      created_at: existing?.created_at || new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    await AIGateway.saveConversation(conv);
  };

  const handleApproveAction = async (msgId: string, action: AIProposedAction) => {
    setActionBusyId(action.id);
    try {
      const exec = await AIGateway.executeApprovedAction(action);
      const updated = messages.map((m) => {
        if (m.id !== msgId || !m.proposed_actions) return m;
        return {
          ...m,
          proposed_actions: m.proposed_actions.map((a) =>
            a.id === action.id
              ? {
                  ...a,
                  status: exec.success ? ('executed' as const) : ('approved' as const),
                  verified_record_id: exec.verifiedRecordId,
                  error: exec.success ? undefined : exec.message,
                }
              : a
          ),
        };
      });
      setMessages(updated);
      if (activeConversationId) {
        await persistMessages(updated, activeConversationId, updated[0]?.content || 'AI Thread', 0, 0);
      }
    } finally {
      setActionBusyId(null);
    }
  };

  const handleRejectAction = async (msgId: string, actionId: string) => {
    const updated = messages.map((m) => {
      if (m.id !== msgId || !m.proposed_actions) return m;
      return {
        ...m,
        proposed_actions: m.proposed_actions.map((a) =>
          a.id === actionId ? { ...a, status: 'rejected' as const } : a
        ),
      };
    });
    setMessages(updated);
    if (activeConversationId) {
      await persistMessages(updated, activeConversationId, updated[0]?.content || 'AI Thread', 0, 0);
    }
  };

  const handleAttachImages = async (files: FileList | File[]) => {
    const list = Array.from(files || []).slice(0, 3);
    if (list.length === 0) return;
    try {
      const prepared = await Promise.all(list.map((f) => prepareImageFile(f)));
      setAttachedImages((prev) => [...prev, ...prepared].slice(0, 3));
      if (routeCategory === 'auto') setRouteCategory('MULTIMODAL');
    } catch (err: any) {
      toast(err?.message || 'Unable to attach image.', 'error');
    }
  };

  const sendPromptText = async (promptText: string) => {
    const imagesToSend = attachedImages;
    const userText = promptText.trim() || (imagesToSend.length > 0 ? 'Analyze the attached image(s).' : '');
    if (!userText || isProcessing) return;

    const convId = activeConversationId || generateId();
    if (!activeConversationId) setActiveConversationId(convId);

    const userMsg: AIChatMessage = {
      id: generateId(),
      role: 'user',
      content: userText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      images: imagesToSend.length > 0 ? imagesToSend : undefined,
    };

    const streamMsgId = generateId();
    const withUser = [...messages, userMsg];
    const streamingPlaceholder: AIChatMessage = {
      id: streamMsgId,
      role: 'assistant',
      content: 'Thinking…',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setMessages([...withUser, streamingPlaceholder]);
    setInputMessage('');
    setAttachedImages([]);
    setIsProcessing(true);
    beginAiThinking();
    let responded = false;
    const abortCtrl = new AbortController();
    streamAbortRef.current = abortCtrl;

    try {
      const activeAgentMeta = MODULAR_AGENTS.find((a) => a.id === selectedAgent);
      const semanticHits = await SemanticMemoryService.searchSemantic(userText, {
        limit: 4,
        minSimilarity: 0.38,
      }).catch(() => []);
      const semanticContextNote =
        semanticHits.length > 0
          ? `\nSemantic Memory Matches:\n${semanticHits
              .map((h) => `- [${h.entity_type.toUpperCase()} · ${Math.round(h.similarity * 100)}%] ${h.title}: ${h.content_excerpt}`)
              .join('\n')}`
          : '';

      const effectiveRoute =
        routeCategory === 'auto'
          ? imagesToSend.length > 0
            ? 'MULTIMODAL'
            : undefined
          : routeCategory;

      const response = await AIGateway.streamPrompt(
        userText,
        {
          provider: selectedProvider,
          modelId: selectedModelId,
          mode: selectedMode,
          routeCategory: effectiveRoute,
          privateOfflineOnly,
          images: imagesToSend.length > 0 ? imagesToSend : undefined,
          signal: abortCtrl.signal,
          projectId: selectedProjectId || undefined,
          history: withUser.slice(-8).map((m) => ({ role: m.role, content: m.content })),
          systemPrompt: `Persona: ${activeAgentMeta?.name || 'Chief of Staff'} (${activeAgentMeta?.role || 'Executive Operating System'}).${semanticContextNote}`,
        },
        {
          onToken: (_delta, accumulated) => {
            setMessages((prev) =>
              prev.map((m) => (m.id === streamMsgId ? { ...m, content: accumulated } : m))
            );
          },
        }
      );

      if (response.configuredProviders) {
        setConfiguredProviders(response.configuredProviders);
      }

      const assistantMsg: AIChatMessage = {
        id: streamMsgId,
        role: 'assistant',
        content: response.providerNotice ? `${response.text}\n\n_${response.providerNotice}_` : response.text,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        provider: response.provider,
        modelId: response.modelId,
        citations: response.citations,
        verified_facts: response.verifiedFacts,
        estimates: response.estimates,
        recommendations: response.recommendations,
        unknowns: response.unknowns,
        tool_calls: response.toolCalls,
        proposed_actions: response.proposedActions,
        usage: {
          inputTokens: response.tokensInput,
          outputTokens: response.tokensOutput,
          estimatedCostUsd: response.estimatedCostUSD,
        },
      };

      const finalMessages = [...withUser, assistantMsg];
      setMessages(finalMessages);
      await persistMessages(
        finalMessages,
        convId,
        userText,
        response.tokensInput + response.tokensOutput,
        response.estimatedCostUSD
      );
      responded = true;
      // Auto-speak the response if voice is enabled
      if (voiceEnabled && voiceCaps.ttsSupported && response.text) {
        ensureVoiceController().speak(response.text);
      }
    } catch (err: any) {
      if (abortCtrl.signal.aborted || err?.name === 'AbortError') {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === streamMsgId
              ? {
                  ...m,
                  content:
                    m.content && m.content !== 'Thinking…'
                      ? `${m.content}\n\n_(Generation stopped by user)_`
                      : 'Generation stopped.',
                }
              : m
          )
        );
      } else {
        const errorMsg: AIChatMessage = {
          id: streamMsgId,
          role: 'assistant',
          content: `Chief of Staff Error: ${err?.message || 'Execution failed.'}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        setMessages([...withUser, errorMsg]);
      }
    } finally {
      streamAbortRef.current = null;
      endAiThinking(responded);
      setIsProcessing(false);
    }
  };

  const handleStopStreaming = () => {
    streamAbortRef.current?.abort();
    AIGateway.cancel();
    setIsProcessing(false);
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendPromptText(inputMessage);
  };

  const handleGenerateBriefing = async () => {
    if (isGeneratingBriefing) return;
    setIsGeneratingBriefing(true);
    try {
      let devReport: any = null;
      try {
        const dRes = await fetch('/api/integrations/sync?action=dev_status');
        if (dRes.ok && (dRes.headers.get('content-type') || '').includes('application/json')) {
          devReport = await dRes.json();
        }
      } catch {
        /* non-fatal if static mode */
      }
      const briefing = await buildExecutiveDailyBriefing({
        useAI: anyServerLlmConfigured,
        devReport,
      });
      const convId = activeConversationId || generateId();
      if (!activeConversationId) setActiveConversationId(convId);
      const userMsg: AIChatMessage = {
        id: generateId(),
        role: 'user',
        content: `Generate Executive Daily Briefing (${briefing.dateISO})`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      const assistantMsg: AIChatMessage = {
        id: generateId(),
        role: 'assistant',
        content: briefing.summaryMarkdown,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        provider: briefing.aiEnhanced ? 'gemini' : 'local_heuristic',
        modelId: briefing.providerUsed || 'executive-briefing-v3',
      };
      const nextMsgs = [...messages, userMsg, assistantMsg];
      setMessages(nextMsgs);
      setLastBriefing(briefing);
      await persistMessages(nextMsgs, convId, `Daily Briefing — ${briefing.dateISO}`, 0, 0);
    } finally {
      setIsGeneratingBriefing(false);
    }
  };

  const handleDispatchBriefing = async () => {
    if (!lastBriefing || isDispatchingBriefing) return;
    setIsDispatchingBriefing(true);
    try {
      await guardActionExecution({
        actionType: `notify_${briefingChannel}`,
        summary: `Dispatched Executive Daily Briefing (${lastBriefing.dateISO}) via ${briefingChannel}`,
        approvedByHuman: true,
        channel: briefingChannel,
      });

      const supa = getSupabaseClient();
      const token = supa ? (await supa.auth.getSession()).data?.session?.access_token : undefined;
      if (!token) {
        toast('Sign in to Supabase Cloud Sync first to push briefings to external channels.', 'info');
        return;
      }

      const webhookUrl =
        typeof localStorage !== 'undefined' ? localStorage.getItem('yash_custom_n8n_webhook') || undefined : undefined;

      const resp = await fetch('/api/automations/dispatch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action: 'notify',
          channel: briefingChannel,
          title: `Executive Daily Briefing — ${lastBriefing.dateISO}`,
          message: lastBriefing.summaryMarkdown,
          severity: lastBriefing.verifiedCounts.overdueTasks > 0 ? 'warning' : 'info',
          webhookUrl,
        }),
      });
      const body = await resp.json().catch(() => ({}));
      const sent = Array.isArray(body?.results) && body.results.some((r: any) => r.ok);
      toast(
        sent
          ? `Briefing pushed to ${briefingChannel}`
          : body?.results?.[0]?.error || body?.error || 'Channel not configured or dispatch skipped.',
        sent ? 'success' : 'info'
      );
    } finally {
      setIsDispatchingBriefing(false);
    }
  };

  const handleBenchmarkProviders = async () => {
    setIsCheckingProviders(true);
    try {
      const report = await AIGateway.healthCheck({ includeLocalOllama: true });
      setHealthReports(report.providers);
      setRecommendedProviderNote(report.recommended.reason);
    } finally {
      setIsCheckingProviders(false);
    }
  };

  const handleRunComparison = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comparePrompt.trim() || isComparing) return;
    setIsComparing(true);
    setComparisonResults([]);
    try {
      const modelsToCompare = ['gemini-auto', 'openrouter/auto', 'gpt-4o-mini', 'claude-haiku-5-5'];
      const results = await AIGateway.compareModels(comparePrompt.trim(), modelsToCompare);
      setComparisonResults(results);
    } finally {
      setIsComparing(false);
    }
  };

  const anyServerLlmConfigured = Object.values(configuredProviders).some(Boolean);
  const modes: { id: AIMode; label: string; icon: React.ElementType }[] = [
    { id: 'personal', label: 'Daily Ops', icon: CheckCircle },
    { id: 'engineering', label: 'Robotics & Eng', icon: Wrench },
    { id: 'startup', label: 'Pawan Shakti & V3F', icon: Wind },
    { id: 'research', label: 'Research', icon: FileText },
    { id: 'meeting', label: 'Meetings', icon: Calendar },
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-4 pb-8 flex flex-col min-h-[680px]">
      {/* Clean Responsive Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-[var(--hub-line)]">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-2xl font-bold font-heading text-[var(--hub-ink)] flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[var(--hub-accent)] shrink-0" />
            <span>Ask Jarvis AI</span>
          </h2>
          <p className="text-xs text-[var(--hub-muted)] mt-0.5 hidden sm:block">
            Connected directly to your tasks, projects, calendar, and notes.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={handleGenerateBriefing}
            disabled={isGeneratingBriefing}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--hub-line)] bg-[var(--hub-surface)] text-[var(--hub-ink)] text-xs font-semibold hover:border-[var(--hub-accent)]/50 transition-colors cursor-pointer disabled:opacity-50"
            title="Synthesize verified Daily Executive Briefing"
          >
            <Calendar className="w-3.5 h-3.5 text-[var(--hub-accent)]" />
            <span className="hidden sm:inline">{isGeneratingBriefing ? 'Briefing...' : 'Daily Briefing'}</span>
          </button>

          <button
            onClick={handleStartNewConversation}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--hub-accent)] text-[var(--hub-accent-ink)] text-xs font-semibold hover:bg-[var(--hub-accent-hover)] transition-colors cursor-pointer shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Chat</span>
          </button>

          <button
            onClick={() => setIsHistoryOpen(!isHistoryOpen)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
              isHistoryOpen
                ? 'bg-[var(--hub-accent)]/10 text-[var(--hub-accent)] border-[var(--hub-accent)]/40'
                : 'bg-[var(--hub-surface)] border-[var(--hub-line)] text-[var(--hub-ink)] hover:border-[var(--hub-accent)]/40'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">History</span>
            {conversations.length > 0 && (
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-[var(--hub-bg)] text-[var(--hub-muted)]">
                {conversations.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setIsOptionsOpen(!isOptionsOpen)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
              isOptionsOpen || isConfigOpen || isToolsOpen || isCompareMode
                ? 'bg-[var(--hub-accent)]/10 text-[var(--hub-accent)] border-[var(--hub-accent)]/40'
                : 'bg-[var(--hub-surface)] border-[var(--hub-line)] text-[var(--hub-muted)] hover:text-[var(--hub-ink)]'
            }`}
            title="Model, Project Scope, Tools & Compare"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Options</span>
          </button>
        </div>
      </div>

      {/* Collapsible Advanced Controls Drawer (Hidden by default for simplicity) */}
      {lastBriefing && (
        <div className="rounded-xl bg-[var(--hub-surface)] border border-[var(--hub-accent)]/35 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="min-w-0">
            <span className="font-semibold text-[var(--hub-ink)]">Briefing Ready ({lastBriefing.dateISO}):</span>{' '}
            <span className="text-[var(--hub-muted)]">{lastBriefing.headline}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <select
              aria-label="Briefing push channel"
              value={briefingChannel}
              onChange={(e) => setBriefingChannel(e.target.value as any)}
              className="px-2 py-1 rounded-lg border border-[var(--hub-line)] bg-[var(--hub-bg)] text-xs text-[var(--hub-ink)]"
            >
              <option value="webhook">Webhook / n8n</option>
              <option value="telegram">Telegram</option>
              <option value="discord">Discord</option>
              <option value="all">All Channels</option>
            </select>
            <button
              type="button"
              onClick={handleDispatchBriefing}
              disabled={isDispatchingBriefing}
              className="px-3 py-1 rounded-lg bg-[var(--hub-accent)] text-[var(--hub-accent-ink)] font-semibold cursor-pointer disabled:opacity-50"
            >
              {isDispatchingBriefing ? 'Sending...' : 'Push Briefing (L2)'}
            </button>
            <button
              type="button"
              onClick={() => setLastBriefing(null)}
              aria-label="Dismiss briefing dispatch bar"
              className="text-[var(--hub-muted)] hover:text-[var(--hub-ink)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
      {isOptionsOpen && (
        <div className="bg-[var(--hub-surface)] border border-[var(--hub-line)] rounded-2xl p-3.5 space-y-3 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[var(--hub-bg)] border border-[var(--hub-line)] text-xs">
                <FolderGit2 className="w-3.5 h-3.5 text-[var(--hub-accent)]" />
                <select
                  value={selectedProjectId}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  aria-label="Scope AI context to project"
                  className="bg-transparent font-medium text-[var(--hub-ink)] focus:outline-none cursor-pointer max-w-[180px]"
                >
                  <option value="">All Workspace Context</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title.slice(0, 32)}
                    </option>
                  ))}
                </select>
              </div>

              <button
                onClick={() => setIsConfigOpen(!isConfigOpen)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium border cursor-pointer ${
                  isConfigOpen
                    ? 'bg-[var(--hub-accent)] text-[var(--hub-accent-ink)] border-[var(--hub-accent)]'
                    : 'bg-[var(--hub-bg)] border-[var(--hub-line)] text-[var(--hub-ink)]'
                }`}
              >
                <Cpu className="w-3.5 h-3.5" />
                <span>{anyServerLlmConfigured ? selectedModelId : 'Grounded Engine'}</span>
              </button>

              <button
                onClick={() => setIsToolsOpen(!isToolsOpen)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium border cursor-pointer ${
                  isToolsOpen
                    ? 'bg-[var(--hub-accent)] text-[var(--hub-accent-ink)] border-[var(--hub-accent)]'
                    : 'bg-[var(--hub-bg)] border-[var(--hub-line)] text-[var(--hub-ink)]'
                }`}
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>Tools ({discoveredTools.length})</span>
              </button>

              <button
                onClick={() => setIsCompareMode(!isCompareMode)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium border cursor-pointer ${
                  isCompareMode
                    ? 'bg-purple-600 text-white border-purple-600'
                    : 'bg-[var(--hub-bg)] border-[var(--hub-line)] text-[var(--hub-ink)]'
                }`}
              >
                <Columns3 className="w-3.5 h-3.5" />
                <span>Compare Models</span>
              </button>

              <button
                type="button"
                onClick={() => setIsGatewayModalOpen(true)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium border border-[var(--hub-line)] bg-[var(--hub-bg)] text-[var(--hub-ink)] hover:border-[var(--hub-accent)]/60 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5 text-[var(--hub-accent)]" />
                <span>Providers &amp; Keys</span>
              </button>
            </div>

            <div className="flex items-center gap-2 text-[11px]">
              <Badge variant={anyServerLlmConfigured ? 'emerald' : 'amber'}>
                {anyServerLlmConfigured ? 'Cloud AI Active' : 'Local Grounded Mode'}
              </Badge>
              <span className="font-mono text-[var(--hub-muted)]">
                {totalTokensLogged > 0
                  ? `${totalTokensLogged.toLocaleString()} tok • $${totalCostLogged.toFixed(4)}`
                  : 'Zero spend'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[var(--hub-line)]/70">
            {modes.map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  onClick={() => setSelectedMode(m.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    selectedMode === m.id
                      ? 'bg-[var(--hub-accent)] text-[var(--hub-accent-ink)] border-[var(--hub-accent)]'
                      : 'bg-[var(--hub-bg)] border-[var(--hub-line)] text-[var(--hub-muted)] hover:text-[var(--hub-ink)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Compact Horizontal Focus Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {MODULAR_AGENTS.map((agent) => {
          const Icon = agent.icon;
          const active = selectedAgent === agent.id;
          return (
            <button
              key={agent.id}
              onClick={() => {
                setSelectedAgent(agent.id);
                if (agent.id === 'startup_advisor') setSelectedMode('startup');
                else if (agent.id === 'robotics') setSelectedMode('engineering');
                else if (agent.id === 'research') setSelectedMode('research');
                else if (agent.id === 'planning' || agent.id === 'productivity') setSelectedMode('personal');
                else if (agent.id === 'execution') setSelectedMode('engineering');
              }}
              className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all cursor-pointer ${
                active
                  ? 'bg-[var(--hub-accent)] text-[var(--hub-accent-ink)] border-[var(--hub-accent)] shadow-xs'
                  : 'bg-[var(--hub-surface)] border-[var(--hub-line)] text-[var(--hub-muted)] hover:text-[var(--hub-ink)] hover:border-[var(--hub-accent)]/40'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{agent.name}</span>
            </button>
          );
        })}
      </div>

      {/* Tools Discovery Panel */}
      {isToolsOpen && (
        <div className="bg-[var(--hub-surface)] border border-[var(--hub-line)] rounded-xl p-4 space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--hub-ink)]">
              Registered Chief of Staff Tools ({toolSource === 'server' ? 'Server /api/ai/chat' : 'Local Manifest'})
            </h3>
            <button onClick={() => setIsToolsOpen(false)} className="text-xs text-[var(--hub-muted)] cursor-pointer">
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
            {discoveredTools.map((tool) => (
              <div key={tool.name} className="p-2.5 rounded-lg bg-[var(--hub-bg)] border border-[var(--hub-line)] space-y-1">
                <div className="flex items-center justify-between gap-1">
                  <code className="font-mono font-bold text-[11px] text-[var(--hub-accent)]">{tool.name}</code>
                  <Badge variant={tool.level === 'read' ? 'blue' : 'purple'}>
                    {tool.level === 'read' ? 'Read' : 'Approval Gate'}
                  </Badge>
                </div>
                <p className="text-[11px] text-[var(--hub-muted)] leading-snug">{tool.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Provider Config Drawer + Live Speed & Health Check */}
      {isConfigOpen && (
        <div className="bg-[var(--hub-surface)] border border-[var(--hub-line)] rounded-xl p-4 space-y-4 shadow-xs text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-[var(--hub-ink)]">
              Unified AI Provider Router (Server-Managed Env Keys + Browser Local Ollama)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleBenchmarkProviders}
                disabled={isCheckingProviders}
                className="px-3 py-1 rounded-lg bg-[var(--hub-accent)] text-[var(--hub-accent-ink)] font-semibold hover:bg-[var(--hub-accent-hover)] cursor-pointer disabled:opacity-50"
              >
                {isCheckingProviders ? 'Checking Latency...' : 'Check All Providers'}
              </button>
              <button onClick={() => setIsConfigOpen(false)} className="text-[var(--hub-muted)] cursor-pointer">
                Close
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[var(--hub-muted)] mb-1">Routing Mode / Provider</label>
              <select
                value={selectedProvider}
                onChange={(e) => {
                  const p = e.target.value as AIProvider;
                  setSelectedProvider(p);
                  localStorage.setItem('yash_ai_provider', p);
                }}
                className="w-full px-3 py-2 rounded-lg border border-[var(--hub-line)] bg-[var(--hub-bg)] text-[var(--hub-ink)]"
              >
                <option value="auto">Smart Auto — Fastest Healthy Configured AI (Failover Enabled)</option>
                <option value="gemini">Google Gemini ({configuredProviders.gemini ? 'Active' : 'Needs GEMINI_API_KEY'})</option>
                <option value="openrouter">OpenRouter Multi-Model ({configuredProviders.openrouter ? 'Active' : 'Needs OPENROUTER_API_KEY'})</option>
                <option value="openai">OpenAI ({configuredProviders.openai ? 'Active' : 'Needs OPENAI_API_KEY'})</option>
                <option value="anthropic">Anthropic Claude ({configuredProviders.anthropic ? 'Active' : 'Needs ANTHROPIC_API_KEY'})</option>
                <option value="huggingface">Hugging Face Router ({configuredProviders.huggingface ? 'Active' : 'Needs HF_TOKEN'})</option>
                <option value="ollama">Ollama Local ({configuredProviders.ollama ? 'Server URL Set' : 'localhost:11434'})</option>
                <option value="local_heuristic">Grounded Deterministic Only (Offline / Zero Cost)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[var(--hub-muted)] mb-1">Target Model</label>
              <select
                value={selectedModelId}
                onChange={(e) => {
                  setSelectedModelId(e.target.value);
                  localStorage.setItem('yash_ai_model', e.target.value);
                }}
                className="w-full px-3 py-2 rounded-lg border border-[var(--hub-line)] bg-[var(--hub-bg)] text-[var(--hub-ink)]"
              >
                {SUPPORTED_MODELS.map((m) => (
                  <option key={m.modelId} value={m.modelId}>
                    {m.displayName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block font-semibold text-[var(--hub-muted)] mb-1">JARVIS 5.0 Route Category</label>
              <select
                aria-label="Route Category"
                value={routeCategory}
                onChange={(e) => {
                  const next = e.target.value as 'auto' | TaskRouteCategory;
                  setRouteCategory(next);
                  localStorage.setItem('yash_ai_route_category', next);
                }}
                className="w-full px-3 py-2 rounded-lg border border-[var(--hub-line)] bg-[var(--hub-bg)] text-[var(--hub-ink)]"
              >
                <option value="auto">Auto Classify (Task Intent)</option>
                <option value="FAST">FAST — Low Latency &amp; Concise</option>
                <option value="REASONING">REASONING — Architecture &amp; Strategy</option>
                <option value="CODING">CODING — Debug, Refactor &amp; Code</option>
                <option value="MULTIMODAL">MULTIMODAL — Vision &amp; Docs</option>
                <option value="LOCAL">LOCAL — Private On-Device Only</option>
              </select>
            </div>

            <div className="flex flex-col justify-end gap-2">
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-[var(--hub-line)] bg-[var(--hub-bg)]">
                <label className="flex items-center gap-2 cursor-pointer text-[var(--hub-ink)]">
                  <input
                    type="checkbox"
                    checked={privateOfflineOnly}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setPrivateOfflineOnly(next);
                      localStorage.setItem('yash_ai_private_offline', String(next));
                    }}
                  />
                  <Lock className="w-3.5 h-3.5 text-[var(--hub-accent)]" />
                  <span className="font-medium">Private / Local Only</span>
                </label>
                <Badge variant={localRuntimeOnline ? 'emerald' : 'gray'}>
                  {localRuntimeOnline ? 'Local Agent On' : 'Local Unpaired'}
                </Badge>
              </div>
            </div>
          </div>

          {recommendedProviderNote && (
            <div className="p-2.5 rounded-lg bg-teal-500/10 border border-teal-500/25 text-[var(--hub-ink)]">
              <span className="font-semibold text-teal-600 dark:text-teal-300">Fastest verified route: </span>
              {recommendedProviderNote}
            </div>
          )}

          {healthReports.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {healthReports.map((rep) => (
                <div
                  key={rep.id}
                  className="p-2.5 rounded-xl bg-[var(--hub-bg)] border border-[var(--hub-line)] space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--hub-ink)]">{rep.name}</span>
                    <Badge
                      variant={
                        rep.status === 'connected'
                          ? 'emerald'
                          : rep.status === 'degraded'
                          ? 'amber'
                          : 'gray'
                      }
                    >
                      {rep.status === 'connected'
                        ? `${rep.latencyMs ?? '?'} ms`
                        : rep.status.replace('_', ' ')}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-[var(--hub-muted)] leading-snug">{rep.note}</p>
                  <div className="flex flex-wrap gap-1 pt-0.5 text-[10px] font-mono text-[var(--hub-muted)]">
                    {rep.capabilities.tools && <span className="px-1.5 py-0.5 rounded bg-[var(--hub-surface)] border border-[var(--hub-line)]">Tools</span>}
                    {rep.capabilities.embeddings && <span className="px-1.5 py-0.5 rounded bg-[var(--hub-surface)] border border-[var(--hub-line)]">Embed</span>}
                    {rep.capabilities.localPrivate && <span className="px-1.5 py-0.5 rounded bg-[var(--hub-surface)] border border-[var(--hub-line)]">Local</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Model Comparison View */}
      {isCompareMode ? (
        <div className="bg-[var(--hub-surface)] border border-[var(--hub-line)] rounded-xl p-5 space-y-4">
          <form onSubmit={handleRunComparison} className="flex gap-2">
            <input
              type="text"
              value={comparePrompt}
              onChange={(e) => setComparePrompt(e.target.value)}
              placeholder="Run one grounded prompt across Gemini, OpenAI, and Claude..."
              className="flex-1 px-4 py-2 rounded-xl border border-[var(--hub-line)] bg-[var(--hub-bg)] text-sm text-[var(--hub-ink)]"
            />
            <button
              type="submit"
              disabled={isComparing || !comparePrompt.trim()}
              className="px-4 py-2 rounded-xl bg-purple-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {isComparing ? 'Running...' : 'Compare'}
            </button>
          </form>
          {comparisonResults.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              {comparisonResults.map((res, idx) => (
                <div key={idx} className="p-4 rounded-xl bg-[var(--hub-bg)] border border-[var(--hub-line)] space-y-2 text-xs">
                  <div className="flex items-center justify-between font-bold text-[var(--hub-ink)]">
                    <span>{res.modelId}</span>
                    <span className="font-mono text-[var(--hub-muted)]">{res.latencyMs}ms</span>
                  </div>
                  <div className="whitespace-pre-wrap text-[var(--hub-ink)] max-h-[340px] overflow-y-auto">
                    {res.response}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[540px]">
          {/* Optional History Sidebar (only when toggled on) */}
          {isHistoryOpen && (
            <div className="lg:col-span-3 space-y-3">
              <div className="bg-[var(--hub-surface)] border border-[var(--hub-line)] rounded-2xl p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--hub-muted)]">
                    Recent Chats
                  </span>
                  <button
                    onClick={() => setIsHistoryOpen(false)}
                    className="text-xs text-[var(--hub-muted)] hover:text-[var(--hub-ink)] cursor-pointer"
                  >
                    Hide
                  </button>
                </div>
                {conversations.length === 0 ? (
                  <p className="text-xs text-[var(--hub-muted)] py-2">
                    No saved chats yet.
                  </p>
                ) : (
                  <div className="space-y-1 max-h-[420px] overflow-y-auto pr-0.5">
                    {conversations.map((conv) => (
                      <div
                        key={conv.id}
                        className={`group flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl text-xs cursor-pointer transition-colors ${
                          activeConversationId === conv.id
                            ? 'bg-[var(--hub-accent)]/12 text-[var(--hub-accent)] font-semibold'
                            : 'text-[var(--hub-ink)] hover:bg-[var(--hub-bg)]'
                        }`}
                        onClick={() => handleSelectConversation(conv)}
                      >
                        <span className="truncate flex-1">{conv.title}</span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteConversation(conv.id);
                          }}
                          aria-label="Delete thread"
                          className="opacity-0 group-hover:opacity-100 text-[var(--hub-muted)] hover:text-red-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Main Full-Width Chat Area */}
          <div
            className={`${
              isHistoryOpen ? 'lg:col-span-9' : 'lg:col-span-12'
            } bg-[var(--hub-surface)] border border-[var(--hub-line)] rounded-2xl flex flex-col overflow-hidden min-h-[540px] shadow-xs`}
          >
            {/* Messages Scroll */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center max-w-xl mx-auto space-y-5 py-8">
                  <div className="w-12 h-12 rounded-2xl bg-[var(--hub-accent)]/12 text-[var(--hub-accent)] flex items-center justify-center">
                    <Sparkles className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-heading font-bold text-lg text-[var(--hub-ink)]">
                      How can I help today?
                    </h3>
                    <p className="text-xs text-[var(--hub-muted)] leading-relaxed">
                      Ask about your tasks, schedule, Pawan Shakti progress, or robotics projects — or tap a prompt below.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full text-left">
                    {QUICK_CHIEF_PROMPTS.slice(0, 4).map((q) => (
                      <button
                        key={q}
                        onClick={() => sendPromptText(q)}
                        disabled={isProcessing}
                        className="p-3 rounded-xl bg-[var(--hub-bg)]/80 border border-[var(--hub-line)] hover:border-[var(--hub-accent)] text-xs font-medium text-[var(--hub-ink)] transition-all cursor-pointer disabled:opacity-50 leading-snug"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[92%] sm:max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed space-y-3 ${
                        msg.role === 'user'
                          ? 'bg-[var(--hub-accent)] text-[var(--hub-accent-ink)] rounded-tr-sm'
                          : 'bg-[var(--hub-bg)] border border-[var(--hub-line)] text-[var(--hub-ink)] rounded-tl-sm'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-4 text-[10px] opacity-75">
                        <span className="font-bold">
                          {msg.role === 'user' ? 'You' : `Chief of Staff (${msg.modelId || 'grounded'})`}
                        </span>
                        <span className="font-mono">
                          {msg.timestamp}
                          {msg.usage && ((msg.usage.inputTokens || 0) + (msg.usage.outputTokens || 0) > 0)
                            ? ` • ${(msg.usage.inputTokens || 0) + (msg.usage.outputTokens || 0)} tok`
                            : msg.role === 'assistant'
                            ? ' • Grounded Deterministic'
                            : ''}
                        </span>
                      </div>

                      {Array.isArray(msg.images) && msg.images.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {msg.images.map((img, i) => (
                            <img
                              key={`${msg.id}-img-${i}`}
                              src={img.dataUrl}
                              alt={img.name || 'Attached image'}
                              className="h-20 w-20 object-cover rounded-lg border border-black/15 dark:border-white/15"
                            />
                          ))}
                        </div>
                      )}
                      {msg.role === 'assistant' ? (
                        <SafeMarkdown content={msg.content} className="text-[13px]" />
                      ) : (
                        <div className="whitespace-pre-wrap text-[13px]">{msg.content}</div>
                      )}

                      {/* Tool Call & Citation Trace */}
                      {msg.role === 'assistant' && msg.tool_calls && msg.tool_calls.length > 0 && (
                        <div className="pt-2 border-t border-[var(--hub-line)] space-y-1.5 text-[11px]">
                          <div className="font-bold text-[var(--hub-muted)] flex items-center gap-1">
                            <Database className="w-3 h-3 text-[var(--hub-accent)]" />
                            <span>Workspace Queries Executed ({msg.tool_calls.length})</span>
                          </div>
                          {msg.tool_calls.map((tc, i) => (
                            <div key={i} className="text-[var(--hub-muted)] flex items-start gap-1.5">
                              <code className="font-mono text-[var(--hub-accent)] shrink-0">{tc.tool}</code>
                              <span>→ {tc.summary}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Verified Action Previews */}
                      {msg.proposed_actions && msg.proposed_actions.length > 0 && (
                        <div className="pt-2 space-y-2">
                          {msg.proposed_actions.map((act) => (
                            <div
                              key={act.id}
                              className="p-3 rounded-xl bg-[var(--hub-surface)] border border-[var(--hub-accent)]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="space-y-0.5 text-xs">
                                <div className="flex items-center gap-1.5 font-bold text-[var(--hub-ink)]">
                                  <ShieldCheck className="w-3.5 h-3.5 text-[var(--hub-accent)]" />
                                  <span>{act.title}</span>
                                </div>
                                <div className="text-[11px] text-[var(--hub-muted)]">{act.description}</div>
                                {act.verified_record_id && (
                                  <div className="text-[11px] text-emerald-700 dark:text-emerald-300 font-mono">
                                    Verified saved ID: {act.verified_record_id.slice(0, 12)}
                                  </div>
                                )}
                                {act.error && (
                                  <div className="text-[11px] text-red-700 dark:text-red-300 flex items-center gap-1">
                                    <AlertTriangle className="w-3 h-3" /> {act.error}
                                  </div>
                                )}
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                {act.status === 'pending' ? (
                                  <>
                                    <button
                                      onClick={() => handleApproveAction(msg.id, act)}
                                      disabled={actionBusyId === act.id}
                                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
                                    >
                                      <Check className="w-3.5 h-3.5" />
                                      <span>{actionBusyId === act.id ? 'Saving...' : 'Approve & Save'}</span>
                                    </button>
                                    <button
                                      onClick={() => handleRejectAction(msg.id, act.id)}
                                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-500/30 text-red-700 dark:text-red-300 text-xs font-semibold hover:bg-red-500/10 cursor-pointer"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                      <span>Reject</span>
                                    </button>
                                  </>
                                ) : (
                                  <Badge
                                    variant={
                                      act.status === 'executed'
                                        ? 'emerald'
                                        : act.status === 'rejected'
                                        ? 'red'
                                        : 'amber'
                                    }
                                  >
                                    {act.status === 'executed' ? 'SAVED & VERIFIED' : act.status.toUpperCase()}
                                  </Badge>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
              {isProcessing && (
                <div className="flex items-center gap-2 text-xs text-[var(--hub-muted)] px-2">
                  <div className="w-2 h-2 rounded-full bg-[var(--hub-accent)] animate-ping" />
                  <span>Querying workspace tools & synthesizing grounded response...</span>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {attachedImages.length > 0 && (
              <div className="px-3.5 pt-2.5 flex flex-wrap gap-2 border-t border-[var(--hub-line)] bg-[var(--hub-bg)]/40">
                {attachedImages.map((img, i) => (
                  <div
                    key={`ask-att-${i}`}
                    className="relative inline-flex items-center gap-2 rounded-xl border border-[var(--hub-line)] bg-[var(--hub-surface)] p-1.5 pr-6 text-xs text-[var(--hub-ink)]"
                  >
                    <img src={img.dataUrl} alt={img.name} className="h-8 w-8 object-cover rounded-lg" />
                    <span className="max-w-[120px] truncate">{img.name}</span>
                    <button
                      type="button"
                      aria-label="Remove attached image"
                      onClick={() => setAttachedImages((prev) => prev.filter((_, idx) => idx !== i))}
                      className="absolute right-1 top-1 p-0.5 rounded-full hover:bg-black/10 dark:hover:bg-white/10"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Chat Input */}
            <form
              onSubmit={handleSendMessage}
              className="p-3.5 border-t border-[var(--hub-line)] bg-[var(--hub-bg)]/60 flex items-center gap-2.5"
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
                disabled={isProcessing}
                className="p-2.5 rounded-xl border border-[var(--hub-line)] bg-[var(--hub-surface)] text-[var(--hub-muted)] hover:text-[var(--hub-ink)] cursor-pointer disabled:opacity-50"
              >
                <ImagePlus className="w-4 h-4" />
              </button>
              {/* Voice mic button */}
              {voiceCaps.sttSupported && (
                <button
                  type="button"
                  onClick={toggleMic}
                  disabled={isProcessing}
                  aria-label={micActive ? 'Stop microphone' : 'Start voice input'}
                  title={micActive ? 'Listening — click to stop' : 'Voice input'}
                  className={`p-2.5 rounded-xl border transition-colors cursor-pointer disabled:opacity-50 ${
                    micActive
                      ? 'border-emerald-400/50 bg-emerald-400/10 text-emerald-300 animate-pulse'
                      : 'border-[var(--hub-line)] bg-[var(--hub-surface)] text-[var(--hub-muted)] hover:text-[var(--hub-ink)]'
                  }`}
                >
                  {micActive ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                </button>
              )}
              <input
                type="text"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onPaste={(e) => {
                  const items = Array.from(e.clipboardData?.items || []);
                  const imgFiles = items
                    .filter((it) => it.type.startsWith('image/'))
                    .map((it) => it.getAsFile())
                    .filter(Boolean) as File[];
                  if (imgFiles.length > 0) void handleAttachImages(imgFiles);
                }}
                aria-label="Message Jarvis AI"
                placeholder={micActive ? 'Listening…' : 'Ask your Chief of Staff (or attach/paste screenshot)...'}
                disabled={isProcessing}
                className="flex-1 px-4 py-2.5 rounded-xl border border-[var(--hub-line)] bg-[var(--hub-surface)] text-sm text-[var(--hub-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--hub-accent)]"
              />
              {isProcessing && (
                <button
                  type="button"
                  onClick={handleStopStreaming}
                  aria-label="Stop generation"
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-red-500/40 bg-red-500/15 text-red-400 text-xs font-semibold hover:bg-red-500/25 transition-colors cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>Stop</span>
                </button>
              )}
              <button
                type="submit"
                disabled={isProcessing || (!inputMessage.trim() && attachedImages.length === 0)}
                className="p-2.5 rounded-xl bg-[var(--hub-accent)] text-[var(--hub-accent-ink)] hover:bg-[var(--hub-accent-hover)] transition-colors cursor-pointer disabled:opacity-50"
                aria-label="Send message"
              >
                <Send className="w-4 h-4" />
              </button>
              {/* Voice speaker toggle */}
              {voiceCaps.ttsSupported && (
                <button
                  type="button"
                  onClick={() => {
                    if (speakingActive) {
                      voiceRef.current?.stopSpeaking();
                    } else {
                      setVoiceEnabled((v) => !v);
                    }
                  }}
                  aria-label={voiceEnabled || speakingActive ? 'Disable auto-speak' : 'Enable auto-speak'}
                  title={voiceEnabled || speakingActive ? 'Auto-speak ON — click to disable' : 'Enable auto-speak replies'}
                  className={`p-2.5 rounded-xl border transition-colors cursor-pointer ${
                    voiceEnabled || speakingActive
                      ? 'border-sky-400/40 bg-sky-400/10 text-sky-300'
                      : 'border-[var(--hub-line)] bg-[var(--hub-surface)] text-[var(--hub-muted)] hover:text-[var(--hub-ink)]'
                  }`}
                >
                  {voiceEnabled || speakingActive ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                </button>
              )}
            </form>
          </div>
        </div>
      )}

      <ProviderGatewayModal
        isOpen={isGatewayModalOpen}
        onClose={() => setIsGatewayModalOpen(false)}
        initialTab="providers"
        onStatusRefresh={refreshGatewayAndLocalStatus}
      />
    </div>
  );
};
