export type Priority = 'low' | 'medium' | 'high' | 'urgent';

export interface Task {
  id: string;
  text: string;
  description?: string;
  area: string;
  priority: Priority;
  due_date?: string; // YYYY-MM-DD
  starred: boolean;
  done: boolean;
  notes?: string;
  plan?: number; // week index if part of the 90-day founder plan
  project_id?: string; // Linked project
  google_task_id?: string; // Mapped Google Task ID
  created_at: string;
  updated_at: string;
  synced?: boolean;
  /** Checklist of small steps inside the task. */
  subtasks?: Subtask[];
  /** Repeats: completing the task creates the next one (see lib/taskModel.ts). */
  recurrence?: Recurrence;
  /** Ids of tasks that must be finished first. */
  blocked_by?: string[];
  /** Board column for open tasks (done tasks are always in Done). */
  stage?: TaskStage;
  /** On a finished repeating task: the id of the next occurrence it created. */
  recurred_to?: string;
}

export interface Subtask {
  id: string;
  text: string;
  done: boolean;
}

export type RecurrenceFreq = 'daily' | 'weekdays' | 'weekly' | 'monthly' | 'yearly';

export interface Recurrence {
  freq: RecurrenceFreq;
  /** Every N days/weeks/months/years (ignored for weekdays). */
  interval: number;
  /** Last allowed due date, 'YYYY-MM-DD'. */
  until?: string;
  /** Monthly/yearly: the series' day of month, so a short month doesn't shift it for good. */
  day?: number;
}

export type TaskStage = 'todo' | 'doing';

export type ProjectStatus = 'planning' | 'active' | 'paused' | 'completed';

export interface ProjectMilestone {
  id: string;
  title: string;
  target_date?: string;
  done: boolean;
}

export interface ProjectGoal {
  id: string;
  title: string;
  target_metric?: string;
  status: 'planned' | 'in_progress' | 'achieved' | 'blocked';
  truth_tag?: 'verified_fact' | 'target' | 'estimate';
}

export interface ProjectDecision {
  id: string;
  title: string;
  decision: string;
  rationale?: string;
  decided_at: string;
  author?: string;
}

export interface ProjectRisk {
  id: string;
  title: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  mitigation: string;
  status: 'open' | 'mitigated' | 'accepted';
  created_at: string;
}

export interface ProjectBlocker {
  id: string;
  title: string;
  owner?: string;
  impact: string;
  status: 'open' | 'resolved';
  created_at: string;
  resolved_at?: string;
}

export interface ProjectProgressReport {
  id: string;
  title: string;
  summary: string;
  verified_facts: string[];
  unknowns: string[];
  next_actions: string[];
  generated_at: string;
  generated_by: 'user' | 'ai_chief_of_staff';
}

export interface ProjectActivityItem {
  id: string;
  action: string;
  details: string;
  timestamp: string;
  actor: string;
}

export interface Project {
  id: string;
  title: string;
  description: string;
  area: string;
  status: ProjectStatus;
  priority: Priority;
  start_date: string;
  target_date: string;
  progress: number; // 0 - 100
  milestones: ProjectMilestone[];
  goals?: ProjectGoal[];
  decisions?: ProjectDecision[];
  risks?: ProjectRisk[];
  blockers?: ProjectBlocker[];
  progress_reports?: ProjectProgressReport[];
  activity_history?: ProjectActivityItem[];
  verification_note?: string;
  repository_url?: string;
  tags?: string[];
  created_at: string;
  updated_at: string;
}

export type EventKind = 'Meeting' | 'Travel' | 'Deadline' | 'Milestone' | 'Other';

export interface EventItem {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  start_time?: string; // HH:mm
  end_time?: string; // HH:mm
  kind: EventKind;
  place?: string;
  area?: string;
  notes?: string;
  google_event_id?: string;
  project_id?: string;
  created_at: string;
  updated_at: string;
}

export interface Meeting {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  start_time: string; // HH:mm
  end_time?: string; // HH:mm
  attendees: string;
  location_or_link: string;
  area: string;
  agenda_and_notes: string;
  action_items?: string;
  status: 'scheduled' | 'completed' | 'cancelled';
  google_meet_link?: string;
  project_id?: string;
  created_at: string;
  updated_at: string;
}

export interface TravelRecord {
  id: string;
  destination: string;
  purpose: string;
  start_date: string; // YYYY-MM-DD
  end_date: string; // YYYY-MM-DD
  mode: 'Flight' | 'Train' | 'Cab / Car' | 'Bus' | 'Other';
  booking_reference?: string;
  area: string;
  cost_estimate?: number;
  notes_and_itinerary?: string;
  status: 'planning' | 'booked' | 'completed';
  created_at: string;
  updated_at: string;
}

/** What kind of entry a note is in the Memory Vault. Absent = plain note. */
export type NoteKind = 'note' | 'reflection' | 'decision' | 'lesson';

export interface Note {
  id: string;
  title: string;
  body: string;
  area?: string;
  pinned: boolean;
  kind?: NoteKind;
  tags?: string[];
  project_id?: string;
  created_at: string;
  updated_at: string;
}

export type ExpenseCategory =
  | 'Food'
  | 'Travel'
  | 'Stay'
  | 'Parcel Charges'
  | 'Tools in Blinkit'
  | 'Business'
  | 'Parts'
  | 'Bills'
  | 'Equipment'
  | 'Other'
  | (string & {});

export type PaymentMethod = 'UPI' | 'Card' | 'Bank Transfer' | 'NetBanking' | 'Cash' | 'CASH' | 'Reimbursement' | 'Other';

export type ExpensePaymentStatus = 'PENDING' | 'CLEARED';
export type ExpenseSheetSyncStatus = 'PENDING' | 'SYNCED' | 'FAILED' | 'NOT_CONFIGURED';
export type ExpenseAttachmentType = 'RECEIPT' | 'INVOICE' | 'PAYMENT_PROOF' | 'CLEARANCE_PROOF' | 'OTHER';

export interface Expense {
  id: string;
  amount: number;
  amount_paise?: number;
  currency?: string;
  category: ExpenseCategory;
  subcategory?: string;
  area: string;
  note: string;
  description?: string;
  date: string; // YYYY-MM-DD
  payment_method?: PaymentMethod;
  transaction_reference?: string;
  payment_status?: ExpensePaymentStatus;
  check_mark?: boolean;
  receipt_attached?: boolean;
  verified?: boolean;
  receipt_doc_id?: string;
  receipt_url?: string;
  linked_task_id?: string;
  project_id?: string;
  source?: 'USER_ENTERED' | 'MANUAL_IMPORT' | 'GOOGLE_SHEETS_IMPORT' | 'QUARANTINE';
  created_by?: string;
  last_verified_at?: string;
  cleared_at?: string;
  cleared_by?: string;
  deleted_at?: string;
  google_sheet_row?: number;
  google_sheet_sync_status?: ExpenseSheetSyncStatus;
  google_sheet_synced_at?: string;
  sync_error?: string;
  status?: 'active' | 'quarantined' | 'archived';
  created_at: string;
  updated_at: string;
}

export interface ExpenseAttachment {
  id: string;
  expense_id: string;
  storage_path: string;
  original_filename: string;
  mime_type: string;
  file_size: number;
  attachment_type: ExpenseAttachmentType;
  local_data_url?: string;
  uploaded_at: string;
  updated_at: string;
}

export interface ExpenseAuditLog {
  id: string;
  expense_id: string;
  action: string;
  previous_value?: Record<string, unknown> | null;
  new_value?: Record<string, unknown> | null;
  reason?: string;
  created_at: string;
}

export interface Contact {
  id: string;
  name: string;
  role: string;
  company?: string;
  phone?: string;
  email?: string;
  area?: string;
  note?: string;
  created_at: string;
  updated_at: string;
}

export interface DocumentItem {
  id: string;
  title: string;
  file_name: string;
  file_size: number;
  mime_type: string;
  tags: string[];
  area?: string;
  notes?: string;
  google_drive_id?: string;
  google_drive_link?: string;
  project_id?: string;
  data_blob?: Blob; // Persistent in IndexedDB
  created_at: string;
  updated_at: string;
}

export interface Area {
  id: string;
  name: string;
  color: string;
  description?: string;
  created_at: string;
  updated_at: string;
}

export interface AppSetting {
  key: string;
  value: any;
  updated_at: string;
}

export interface SyncQueueItem {
  id: string;
  table_name: string;
  record_id: string;
  /** PATCH updates only the columns in payload on an existing row (never inserts). */
  action: 'INSERT' | 'UPDATE' | 'DELETE' | 'PATCH';
  payload: any;
  created_at: string;
  attempts: number;
  /** Last error from the cloud, kept so failures are visible rather than silently retried. */
  last_error?: string;
  last_attempt_at?: string;
}

// Notifications & Reminders
export type NotificationType = 'deadline' | 'meeting' | 'followup' | 'system' | 'ai';

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: NotificationType;
  priority: Priority;
  read: boolean;
  scheduled_for?: string;
  action_link?: string;
  related_record_id?: string;
  created_at: string;
}

// Google Workspace Integration Models
export type GoogleServiceKey =
  | 'calendar'
  | 'gmail'
  | 'drive'
  | 'photos'
  | 'tasks'
  | 'contacts'
  | 'docs'
  | 'sheets';

export interface GoogleServiceStatus {
  enabled: boolean;
  authorized: boolean;
  lastSync?: string;
  error?: string;
}

export interface GoogleWorkspaceConfig {
  connected: boolean;
  email?: string;
  name?: string;
  picture?: string;
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  services?: Record<GoogleServiceKey, GoogleServiceStatus>;
  // Backward compatibility flags
  calendarSyncEnabled?: boolean;
  driveSyncEnabled?: boolean;
  gmailSyncEnabled?: boolean;
  lastCalendarSync?: string;
  lastDriveSync?: string;
  lastGmailSync?: string;
}

export interface GoogleDriveFile {
  id: string;
  name: string;
  mimeType: string;
  webViewLink: string;
  iconLink?: string;
  size?: number;
  modifiedTime?: string;
}

export interface GoogleTaskItem {
  id: string;
  title: string;
  notes?: string;
  status: 'needsAction' | 'completed';
  due?: string;
  updated?: string;
  listId?: string;
  hubTaskId?: string;
  /** Completed task cleared from the list in Google Tasks (not shown there any more). */
  hidden?: boolean;
}

export interface GooglePhotoItem {
  id: string;
  mediaItemId: string;
  filename: string;
  mimeType: string;
  baseUrl: string;
  productUrl?: string;
  description?: string;
  selectedAt: string;
  project_id?: string;
  area?: string;
}

export interface GmailFollowUpItem {
  id: string;
  threadId: string;
  from: string;
  subject: string;
  date: string;
  snippet: string;
  detectedDeadline?: string;
  suggestedAction?: string;
  status: 'pending' | 'addressed' | 'dismissed';
}

// Unified Synchronization Engine Models
export type SyncEngineState = 'synced' | 'syncing' | 'offline' | 'expired' | 'permission_required' | 'failed';

export interface SyncEngineStatus {
  state: SyncEngineState;
  lastSuccessTimestamp?: string;
  activeService?: string;
  pendingQueueCount: number;
  failedCount: number;
  message: string;
}

export interface SyncHistoryRecord {
  id: string;
  service: string;
  action: string;
  status: 'success' | 'warning' | 'error';
  itemCount: number;
  timestamp: string;
  details?: string;
}

export interface DeviceSession {
  id: string; // Persistent installation ID (e.g. dev_win_desk_...)
  deviceName: string; // e.g. "Windows Desktop", "Android Phone"
  platform: 'windows' | 'android' | 'ios' | 'mac' | 'linux' | 'browser';
  browser: string; // e.g. "Chrome 122", "Edge 121"
  deviceType: 'desktop' | 'laptop' | 'mobile' | 'tablet';
  isCurrent: boolean;
  isPwa?: boolean;
  status: 'online' | 'recently_active' | 'offline' | 'revoked';
  syncStatus: 'synced' | 'syncing' | 'offline' | 'pending';
  lastActive: string; // ISO datetime
  lastSyncAt?: string; // ISO datetime
  registeredAt: string; // ISO datetime
  revokedAt?: string;
  appVersion?: string;
  ipAddress?: string;
}

// NeoSapien Device & Personal Memory Ecosystem Models
export type NeoSapienStatus = 'not_configured' | 'disconnected' | 'connected' | 'error';
export type NeoMemorySource = 'wearable_neo1' | 'desktop_meeting' | 'web_import' | 'mcp_sync' | 'webhook';
export type NeoMeetingPlatform = 'google_meet' | 'zoom' | 'microsoft_teams' | 'whatsapp' | 'in_person' | 'phone_call' | 'other';

export interface NeoSpeaker {
  speakerId?: string;
  id?: string;
  name: string;
  isUser?: boolean;
  isCurrentUser?: boolean;
}

export interface NeoActionItem {
  id: string;
  text: string;
  assigneeName?: string;
  detectedDeadline?: string;
  status: 'pending_approval' | 'approved' | 'rejected' | 'synced_to_hub' | 'synced_to_google';
  hubTaskId?: string;
  googleTaskId?: string;
  isCommitment: boolean;
  priority: Priority;
  reconciliationStatus?: 'new_commitment' | 'existing_match' | 'overdue' | 'duplicate' | 'completed' | 'deadline_changed';
}

export interface NeoDecision {
  id: string;
  text: string;
  context?: string;
}

export interface NeoMemory {
  id: string; // Hub internal ID
  originalNeoId?: string; // Original ID from NeoSapien Second Brain
  title: string;
  source: NeoMemorySource;
  platform: NeoMeetingPlatform;
  capturedAt: string; // ISO datetime
  durationMinutes?: number;
  summary: string;
  transcript?: string;
  speakers?: NeoSpeaker[];
  decisions: NeoDecision[];
  actionItems: NeoActionItem[];
  commitments: string[];
  followUps: string[];
  reminders: string[];
  peopleMentioned: string[];
  associatedProjectId?: string;
  associatedArea?: string; // 'PAWAN SHAKTI' | 'MG Automation' | 'IvLabs' | 'Waffle Whizz' | 'Personal'
  associatedGoogleEventId?: string;
  tags: string[];
  importedAt: string;
  syncMethod: 'mcp' | 'webhook' | 'json_export' | 'manual_entry';
  isImportant?: boolean;
  userNotes?: string;
}

export interface NeoMcpConfig {
  enabled: boolean;
  serverUrl: string; // e.g. http://localhost:3000/sse
  authToken?: string;
  authType: 'none' | 'bearer' | 'api_key' | 'custom_header';
  customHeaderName?: string;
  readOnly: boolean;
  status: 'disconnected' | 'connecting' | 'connected' | 'error';
  lastPing?: string;
  lastSyncAt?: string;
  lastError?: string;
  errorMessage?: string;
}

export interface NeoSyncAuditRecord {
  id: string;
  timestamp: string;
  method: 'mcp' | 'webhook' | 'json_export' | 'api';
  status: 'success' | 'warning' | 'error';
  memoriesImported: number;
  memoriesUpdated: number;
  importedCount?: number;
  updatedCount?: number;
  duplicatesSkipped: number;
  failedCount: number;
  details?: string;
}

export interface NeoPrivacySettings {
  allowGeminiAccess: boolean;
  allowOpenAIAccess: boolean;
  allowClaudeAccess: boolean;
  requireExplicitApprovalForTasks: boolean;
  maskSpeakerNames: boolean;
  autoPurgeOlderThanDays?: number;
}

export interface NeoSapienConfig {
  status: NeoSapienStatus;
  deviceName?: string;
  deviceId?: string;
  batteryLevel?: number;
  lastSyncTime?: string;
  bleSupported: boolean;
  autoVoiceTask: boolean;
  autoSummary: boolean;
  webhookSecret?: string;
  mcpConfig?: NeoMcpConfig;
  privacySettings?: NeoPrivacySettings;
}

export interface NeoSapienTranscript {
  id: string;
  timestamp: string;
  audioDurationSeconds?: number;
  transcriptText: string;
  speakers?: { speaker: string; text: string }[];
  extractedTasks: string[];
  extractedNotes: string[];
  source: 'bluetooth_ble' | 'webhook_import' | 'browser_mic';
}

// Multi-Model AI Engine
export type AIProvider =
  | 'auto'
  | 'openai'
  | 'anthropic'
  | 'gemini'
  | 'openrouter'
  | 'huggingface'
  | 'ollama'
  | 'freellmapi'
  | 'local_heuristic';

export type AIMode =
  | 'personal'
  | 'engineering'
  | 'startup'
  | 'research'
  | 'meeting'
  | 'writing';

export interface AIModelConfig {
  provider: AIProvider;
  modelId: string;
  displayName: string;
  contextWindow: number;
  costPer1kInputTokensUSD: number;
  costPer1kOutputTokensUSD: number;
  supportedModes: AIMode[];
  latencyProfile: 'ultra_fast' | 'balanced' | 'deep_reasoning';
  isDefault?: boolean;
}

export interface AIUsageLog {
  id: string;
  provider: AIProvider;
  modelId: string;
  taskMode: AIMode;
  tokensInput: number;
  tokensOutput: number;
  latencyMs: number;
  estimatedCostUSD: number;
  timestamp: string;
}

export interface AIComparisonResult {
  provider: AIProvider;
  modelId: string;
  response: string;
  latencyMs: number;
  tokensUsed: number;
}

export type NavigationTab =
  | 'dashboard'
  | 'buddy'
  | 'my-day'
  | 'projects'
  | 'ai-assistant'
  | 'automations'
  | 'learning-career'
  | 'calendar'
  | 'tasks'
  | 'startup-command'
  | 'robotics-lab'
  | 'knowledge-memory'
  | 'finance'
  | 'health-routine'
  | 'integrations'
  | 'analytics'
  | 'settings'
  // Backward compatibility tabs
  | 'meetings'
  | 'travel'
  | 'notes'
  | 'documents'
  | 'files'
  | 'gmail'
  | 'expenses'
  | 'contacts'
  | 'wind-plan'
  | 'notifications'
  | 'neo-memory'
  | 'system-health'
  | 'goals'
  | 'focus'
  | 'momentum'
  | 'research-feed'
  | 'universe'
  | 'scrolltide';

// ==========================================
// REAL-TIME AI OPERATING SYSTEM SCHEMA (SUPABASE & DEXIE)
// ==========================================

export interface HubIntegration {
  id: string;
  user_id?: string;
  provider: 'neosapien' | 'google_workspace' | 'github' | 'custom_mcp';
  status: 'connected' | 'disconnected' | 'error' | 'pending_auth';
  auth_type: 'oauth2' | 'api_key' | 'webhook' | 'mcp_sse';
  account_id?: string;
  account_email?: string;
  permissions_granted: string[];
  last_successful_sync?: string;
  last_error?: string;
  metadata?: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface ConnectedDevice {
  id: string;
  user_id?: string;
  device_type: 'neo1' | 'desktop_companion' | 'android_companion' | 'ios' | 'other';
  name: string;
  hardware_id?: string;
  firmware_version?: string;
  battery_percentage?: number;
  connection_state: 'connected' | 'disconnected' | 'stale' | 'pairing';
  listening_state: 'listening' | 'idle' | 'sleeping' | 'charging' | 'unknown';
  telemetry_source: 'web_bluetooth' | 'android_companion' | 'desktop_client' | 'cloud_polled';
  last_connected_at?: string;
  last_status_update: string;
  created_at?: string;
}

export interface DeviceStatusHistory {
  id: string;
  device_id: string;
  user_id?: string;
  battery_percentage?: number;
  connection_state: string;
  listening_state: string;
  rssi?: number;
  recorded_at: string;
}

export interface MeetingSummaryRecord {
  id: string;
  user_id?: string;
  meeting_id: string;
  source_memory_id?: string;
  executive_summary: string;
  key_decisions: string[];
  action_items: { text: string; assignee?: string; due?: string }[];
  draft_follow_up_email?: string;
  sentiment?: 'constructive' | 'neutral' | 'urgent' | 'contentious';
  suggested_next_meeting?: string;
  approved_by_user: boolean;
  created_at: string;
  updated_at?: string;
}

export interface SyncJobRecord {
  id: string;
  user_id?: string;
  service: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  records_processed: number;
  records_failed: number;
  idempotency_key: string;
  started_at: string;
  completed_at?: string;
  error_log?: string;
}

export interface IntegrationEventRecord {
  id: string;
  user_id?: string;
  integration_id: string;
  event_type: string;
  payload_summary: string;
  status: 'processed' | 'ignored' | 'failed';
  created_at: string;
}

export interface QuarantinedRecord {
  id: string;
  entity_type: 'expense' | 'task' | 'meeting' | 'event' | 'note' | 'contact' | 'project' | 'other';
  original_id: string;
  original_data: any;
  reason: string;
  source: string;
  created_by: string;
  quarantined_at: string;
}

export interface DataAuditLog {
  id: string;
  timestamp: string;
  action: 'quarantine' | 'delete' | 'merge' | 'verify' | 'import' | 'manual_entry';
  entity_type: string;
  record_id: string;
  details: string;
  performed_by: string;
}

// ==========================================
// STARTUP COMMAND & V3F READINESS MODELS
// ==========================================

export type V3FScore = 0 | 1 | 2 | 3 | 'N/A';

export interface V3FAssessmentItem {
  id: string;
  category:
    | 'Founders, Governance & Compliance'
    | 'Customer & Market'
    | 'Product & Technology'
    | 'GTM & Brand'
    | 'Finance & Funding'
    | 'Traction & Execution';
  parameter: string;
  score: V3FScore;
  evidence: string;
  gap: string;
  owner: string;
  next_action: string;
  due_date: string;
  status: 'pending' | 'in_progress' | 'verified';
}

// ==========================================
// ROBOTICS LAB MODELS
// ==========================================

export interface RoboticsProjectRecord {
  id: string;
  project: 'AgileX PiPER' | '3-Drone Swarm' | 'AWR2944 mmWave' | 'General';
  title: string;
  category: 'Hardware' | 'Software' | 'Simulation' | 'Test Run' | 'Telemetry';
  description: string;
  status: 'planning' | 'active' | 'testing' | 'completed' | 'blocked';
  parameters?: Record<string, any>;
  tags?: string[];
  created_at: string;
  updated_at: string;
}

// ==========================================
// HEALTH, SLEEP & ROUTINE MODELS
// ==========================================

export interface HealthRoutineRecord {
  id: string;
  date: string;
  sleep_hours: number;
  sleep_quality: 'poor' | 'fair' | 'good' | 'optimal';
  bedtime: string;
  wake_time: string;
  deep_work_hours: number;
  energy_rating: number; // 1-10
  routine_completed: string[];
  notes?: string;
}

// ==========================================
// AI CHIEF OF STAFF CONVERSATION & TOOL MODELS
// ==========================================

export interface AIProposedAction {
  id: string;
  type: 'create_task' | 'schedule_event' | 'create_note' | 'log_decision' | 'trigger_automation';
  title: string;
  description: string;
  payload: Record<string, any>;
  status: 'pending' | 'approved' | 'rejected' | 'executed';
  verified_record_id?: string;
  error?: string;
}

export interface AIToolInvocationTrace {
  tool: string;
  args?: Record<string, any>;
  summary?: string;
}

export interface AIChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  provider?: string;
  modelId?: string;
  mode?: 'personal' | 'work' | 'startup' | 'research' | 'project_manager';
  citations?: string[];
  verified_facts?: string[];
  estimates?: string[];
  recommendations?: string[];
  unknowns?: string[];
  tool_calls?: AIToolInvocationTrace[];
  proposed_actions?: AIProposedAction[];
  usage?: {
    inputTokens?: number;
    outputTokens?: number;
    estimatedCostUsd?: number;
  };
  images?: Array<{ name: string; mimeType: string; dataUrl: string }>;
}

export interface AIConversation {
  id: string;
  title: string;
  agent_id: string;
  mode: 'personal' | 'work' | 'startup' | 'research' | 'project_manager';
  project_id?: string;
  messages: AIChatMessage[];
  total_tokens: number;
  total_cost_usd: number;
  created_at: string;
  updated_at: string;
}

// ==========================================
// GOALS & HABITS (local-first; stored on this device)
// ==========================================

export type GoalStatus = 'active' | 'paused' | 'achieved';

export interface Goal {
  id: string;
  title: string;
  /** Why this goal matters — shown as motivation on the goal card. */
  why?: string;
  area: string;
  target_date?: string; // YYYY-MM-DD
  status: GoalStatus;
  created_at: string;
  updated_at: string;
}

/** A concrete step planned for one week (week_start = that week's Monday, YYYY-MM-DD). */
export interface GoalMilestone {
  id: string;
  goal_id: string;
  title: string;
  week_start: string;
  done: boolean;
  done_at?: string;
  created_at: string;
  updated_at: string;
}

export interface Habit {
  id: string;
  title: string;
  goal_id?: string;
  area: string;
  /** Check-ins per Mon–Sun week; 7 = daily. */
  weekly_target: number;
  archived: boolean;
  created_at: string;
  updated_at: string;
}

/** One check-in. id is `${habit_id}:${date}` so a day can never be logged twice. */
export interface HabitLog {
  id: string;
  habit_id: string;
  date: string; // YYYY-MM-DD (local)
  created_at: string;
}

// ---------------------------------------------------------------------------
// Daily Compass & Deep Work. Local-first tables, synced to Supabase by services/sync/lifeSync.ts.
// ---------------------------------------------------------------------------

/** One task placed on a day's plan, in the order the user wants to do it. */
export interface PlanItem {
  task_id: string;
  /** Effort estimate in minutes for this task today. */
  minutes: number;
}

export interface DailyWrapUp {
  wrapped_at: string;
  /** Plan task ids that were finished by wrap-up time. */
  completed_ids: string[];
  /** Plan task ids moved to tomorrow. */
  carried_ids: string[];
  went_well?: string;
  /** Tomorrow's first action: an existing task, or free text that becomes one. */
  first_action_task_id?: string;
}

export interface DailyPlan {
  /** The calendar day, 'YYYY-MM-DD' — also the primary key (one plan per day). */
  id: string;
  available_minutes: number;
  /** Ordered plan. The first three items are the day's Top 3. */
  items: PlanItem[];
  /** Overwhelm-rescue: the plan is cut to one small, doable step. */
  rescue: boolean;
  wrap_up?: DailyWrapUp;
  created_at: string;
  updated_at: string;
}

export type FocusPresetId = '25-5' | '50-10' | '90-20' | 'custom';

export interface FocusDistraction {
  id: string;
  text: string;
  at: string;
  /** Set when the thought was turned into a task. */
  task_id?: string;
}

export interface FocusSession {
  id: string;
  /** Local day the session started, 'YYYY-MM-DD'. */
  date: string;
  preset: FocusPresetId;
  planned_minutes: number;
  break_minutes: number;
  task_id?: string;
  goal_id?: string;
  /** What the session was for, kept even if the task is later deleted. */
  label: string;
  started_at: string;
  ended_at?: string;
  /** Minutes actually focused (pauses excluded). */
  actual_minutes: number;
  /** True when the full planned time ran out, false when ended early. */
  completed: boolean;
  interruptions: number;
  distractions: FocusDistraction[];
  /** 1–5 self-rated focus quality from the end-of-session reflection. */
  focus_rating?: number;
  reflection?: string;
}

// ==========================================
// PROJECT JARVIS 4.0 — AI COMPANION OS MODELS
// ==========================================

export type BuddyVisualState =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'observing'
  | 'working'
  | 'attention'
  | 'error';

export type JarvisPersonalityTone = 'friendly' | 'professional' | 'technical';
export type JarvisPersonalityStyle = 'concise' | 'detailed';

export type CompanionMemoryCategory =
  | 'preference'
  | 'goal'
  | 'project'
  | 'milestone'
  | 'architecture'
  | 'decision'
  | 'unfinished_task'
  | 'learning'
  | 'workflow'
  | 'contact'
  // JARVIS personal-intelligence categories (local until the Phase 3 migration widens the cloud check).
  | 'profile'
  | 'technical_interest'
  | 'skill'
  | 'commitment'
  | 'habit'
  | 'reflection'
  | 'challenge'
  | 'lesson';

/** Where a memory's truth comes from. Only user_confirmed and observation may be treated as fact. */
export type CompanionMemoryOrigin = 'user_confirmed' | 'observation' | 'ai_suggestion';

export interface CompanionMemoryRecord {
  id: string;
  user_id?: string;
  category: CompanionMemoryCategory;
  title: string;
  content: string;
  source: 'conversation' | 'awareness' | 'manual' | 'briefing' | 'tool';
  source_ref?: string;
  project?: string;
  importance: number; // 1-10
  confidence: number; // 0-1
  durability: 'long_term' | 'temporary';
  expires_at?: string;
  verified_by_user: boolean;
  contradicts_id?: string;
  /** suggested = AI proposal awaiting review (never used as fact); outdated = user marked no longer true. */
  status: 'active' | 'superseded' | 'archived' | 'suggested' | 'outdated';
  origin?: CompanionMemoryOrigin;
  /** When the user last confirmed this is still true. */
  last_verified_at?: string;
  /** private = shown only in the memory view; agents = may be used as context in conversations. */
  visibility?: 'private' | 'agents';
  tags: string[];
  created_at: string;
  updated_at: string;
}

export type CompanionTimelineKind =
  | 'live_observation'
  | 'historical_info'
  | 'ai_inference'
  | 'recommendation'
  | 'pending_approval'
  | 'executed_action'
  | 'learned_memory'
  | 'error';

export interface CompanionTimelineItem {
  id: string;
  user_id?: string;
  kind: CompanionTimelineKind;
  source: string;
  agent_id?: string;
  project?: string;
  title: string;
  summary: string;
  importance: 'low' | 'normal' | 'high' | 'critical';
  status: 'recorded' | 'pending_approval' | 'approved' | 'rejected' | 'executed' | 'failed' | 'dismissed';
  action_url?: string;
  metadata?: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface AwarenessSourceRecord {
  id: string;
  status: 'connected' | 'not_configured' | 'degraded' | 'error' | 'paused';
  enabled: boolean;
  poll_interval_minutes: number;
  cursor_token?: string;
  last_checked_at?: string;
  last_event_at?: string;
  last_error?: string;
  latest_summary?: string;
  metadata?: Record<string, any>;
  updated_at: string;
}

export type BuddyAgentRole =
  | 'executive'
  | 'startup'
  | 'robotics'
  | 'research'
  | 'developer'
  | 'productivity'
  | 'knowledge'
  | 'thinking_partner'
  | 'growth_coach'
  | 'strategist'
  | 'accountability';

export interface JarvisCompanionSettings {
  personalityTone: JarvisPersonalityTone;
  personalityStyle: JarvisPersonalityStyle;
  preferredProvider: 'auto' | 'gemini' | 'openai' | 'anthropic' | 'openrouter' | 'huggingface' | 'ollama';
  costBudget: 'low' | 'balanced' | 'best';
  voiceEnabled: boolean;
  autoSpeakReplies: boolean;
  voiceRate: number;
  proactiveEnabled: boolean;
  morningBriefingTime: string; // HH:mm
  eveningBriefingTime: string; // HH:mm
  weeklyReviewDay: number; // 0 = Sun
  weeklyReviewTime: string; // HH:mm
  quietHoursEnabled: boolean;
  quietHoursStart: string; // HH:mm
  quietHoursEnd: string; // HH:mm
  minProactiveImportance: number; // 1-10
  autoExtractMemories: boolean;
  allowExternalContactsMemory: boolean;
  updated_at: string;
}

