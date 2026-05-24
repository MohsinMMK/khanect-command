export type Health = {
  service: string;
  status: string;
  dependencies: Record<string, string>;
};

export type User = {
  id: number;
  username: string;
  email: string;
};

export type Workspace = {
  id: string;
  name: string;
  slug: string;
  ai_provider?: 'local_extractive' | 'ollama' | 'openai';
  ai_model?: string;
  role?: 'owner' | 'admin' | 'member' | '';
  created_at: string;
  updated_at?: string;
};

export type AuthSession = {
  authenticated: boolean;
  user: User | null;
  active_workspace: Workspace | null;
  workspaces: Workspace[];
};

export type ProviderCredential = {
  id: string;
  workspace: string;
  provider: 'openai';
  configured: boolean;
  secret_fingerprint: string;
  secret_last4: string;
  model: string;
  enabled: boolean;
  allowed_capabilities: string[];
  last_validated_at: string | null;
  last_validation_status: string;
  last_error_code: string;
  created_at: string;
  updated_at: string;
};

export type AiProviderSettings = {
  workspace: Workspace;
  provider: 'local_extractive' | 'ollama' | 'openai';
  model: string;
  openai_enabled: boolean;
  model_choices: string[];
  credential: ProviderCredential | null;
};

export type Meeting = {
  id: string;
  workspace: string;
  title: string;
  status: 'active' | 'ended' | 'archived';
  started_at: string;
  ended_at: string | null;
  created_at: string;
  updated_at: string;
};

export type TranscriptSegment = {
  id: string;
  workspace: string;
  meeting: string;
  speaker: string;
  text: string;
  source: string;
  start_ms: number;
  end_ms: number;
  confidence: number | null;
  revision: number;
  created_at: string;
};

export type UploadedContext = {
  id: string;
  workspace: string;
  name: string;
  mime_type: string;
  content: string;
  status: string;
  brief_status: string;
  pre_meeting_brief: string;
  created_at: string;
};

export type GeneratedArtifact = {
  id: string;
  workspace: string;
  meeting: string;
  kind: 'mermaid' | 'chart' | 'pptx' | 'canvas';
  title: string;
  status: string;
  content_json: Record<string, unknown>;
  file_path: string;
  has_file?: boolean;
  download_url?: string;
  canvas_scene?: string | null;
  error_message: string;
  created_at: string;
};

export type CanvasSceneSourceType = 'manual' | 'artifact' | 'mermaid' | 'ai_scene';
export type CanvasSceneStatus = 'ready' | 'saving' | 'failed' | 'conflict';
export type CanvasSceneJson = Record<string, unknown>;

export type CanvasScene = {
  id: string;
  workspace: string;
  meeting: string;
  artifact: string | null;
  source_type: CanvasSceneSourceType;
  source_text: string;
  scene_json: CanvasSceneJson;
  version: number;
  status: CanvasSceneStatus;
  last_error: string;
  created_at: string;
  updated_at: string;
};

export type CanvasSceneUpdatePayload = {
  version: number;
  scene_json?: CanvasSceneJson;
  source_type?: CanvasSceneSourceType;
  source_text?: string;
  artifact?: string | null;
  /** Client-generated UUID for server-side save deduplication. */
  idempotency_key?: string;
};

export type AudioChunk = {
  id: string;
  workspace: string;
  meeting: string;
  storage_path: string;
  start_ms: number;
  end_ms: number;
  status: 'queued' | 'transcribed' | 'failed' | string;
  attempts: number;
  last_error: string;
  created_at: string;
};

export type MeetingDecision = {
  id: string;
  workspace: string;
  meeting: string;
  transcript_segment: string | null;
  title: string;
  description: string;
  status: 'proposed' | 'accepted' | 'superseded' | 'reversed';
  source: 'manual' | 'ai' | 'imported';
  decided_by: string;
  decided_at: string | null;
  confidence: number | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type ActionItemMetadata = {
  completion_notes?: string;
} & Record<string, unknown>;

export type WorkspaceSearchMethod = 'vector' | 'keyword_fallback';

export type WorkspaceSearchExplain = {
  query_tokens: string[];
  matched_fields: string[];
  reason: string;
  provider_status: string;
  method: WorkspaceSearchMethod;
};

export type WorkspaceSearchSourceType = 'uploaded_context' | 'transcript_segment' | 'decision' | 'action_item';

export type WorkspaceSearchUploadedContextMetadata = {
  upload_name: string;
  created_at: string;
};

export type WorkspaceSearchTranscriptMetadata = {
  speaker: string;
  created_at: string;
};

export type WorkspaceSearchDecisionMetadata = {
  status: string;
  decided_by: string;
  created_at: string;
};

export type WorkspaceSearchActionItemMetadata = ActionItemMetadata & {
  status: string;
  owner_label: string;
  completed_at: string | null;
  created_at: string;
};

export type WorkspaceSearchMetadata =
  | WorkspaceSearchUploadedContextMetadata
  | WorkspaceSearchTranscriptMetadata
  | WorkspaceSearchDecisionMetadata
  | WorkspaceSearchActionItemMetadata;

export type ActionItem = {
  id: string;
  workspace: string;
  meeting: string;
  transcript_segment: string | null;
  title: string;
  description: string;
  status: 'open' | 'in_progress' | 'done' | 'blocked' | 'canceled';
  source: 'manual' | 'ai' | 'imported';
  owner_label: string;
  due_at: string | null;
  completed_at: string | null;
  confidence: number | null;
  metadata: ActionItemMetadata;
  created_at: string;
  updated_at: string;
};

export type WorkspaceSearchResult = {
  id: string;
  text: string;
  source_type: WorkspaceSearchSourceType;
  source_id: string | null;
  meeting_id: string | null;
  meeting_title: string | null;
  title: string;
  snippet: string;
  score: number;
  distance?: number;
  method: WorkspaceSearchMethod;
  explain: WorkspaceSearchExplain;
  metadata: WorkspaceSearchMetadata;
};

export type WorkspaceSearchResponse = {
  query: string;
  results: WorkspaceSearchResult[];
};

export type MeetingCommand = {
  id: string;
  workspace: string;
  meeting: string;
  job: string | null;
  transcript_segment: string | null;
  source: string;
  command_text: string;
  command_type: 'summary_refresh' | 'research_search' | 'artifact_request' | 'agentic_workflow' | 'unsupported';
  status: 'queued' | 'running' | 'completed' | 'failed' | 'unsupported';
  result: Record<string, unknown>;
  result_text: string;
  error_message: string;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type MeetingSummary = {
  id: string;
  workspace: string;
  meeting: string;
  job: string | null;
  status: 'queued' | 'running' | 'ready' | 'failed';
  source: 'auto' | 'manual';
  revision: number;
  summary_text: string;
  key_points: string[];
  open_questions: string[];
  context_refs: Array<Record<string, unknown>>;
  transcript_segment_count: number;
  from_segment: string | null;
  to_segment: string | null;
  model_name: string;
  error_message: string;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type JobRun = {
  id: string;
  workspace: string | null;
  job_type: string;
  status: 'queued' | 'running' | 'succeeded' | 'failed' | 'dead_letter';
  provider: string;
  attempts: number;
  max_attempts: number;
  input: Record<string, unknown>;
  output: Record<string, unknown>;
  last_error: string;
  created_at: string;
  updated_at: string;
};

export type ResearchResult = {
  id: string;
  workspace: string;
  meeting: string;
  task: string;
  title: string;
  url: string;
  snippet: string;
  source: string;
  score: number | null;
  published_at: string;
  metadata: Record<string, unknown>;
  created_at: string;
};

export type ResearchTask = {
  id: string;
  workspace: string;
  meeting: string;
  job: string | null;
  query: string;
  trigger_source: string;
  status: 'queued' | 'running' | 'ready' | 'failed' | string;
  summary: string;
  error_message: string;
  metadata: Record<string, unknown>;
  results: ResearchResult[];
  created_at: string;
  updated_at: string;
};

export type WorkflowRun = {
  id: string;
  workspace: string | null;
  meeting: string | null;
  job: string | null;
  workflow_type: 'war_room' | 'future_simulation' | 'stakeholder_panel' | 'memory_mint' | 'artifact_pack' | string;
  status: 'queued' | 'running' | 'paused_for_approval' | 'succeeded' | 'failed' | string;
  metadata: Record<string, any>;
  created_at: string;
  updated_at: string;
};

export type ToolCall = {
  id: string;
  workspace: string | null;
  meeting: string | null;
  workflow: string | null;
  job: string | null;
  tool_name: string;
  status: string;
  input: Record<string, any>;
  output: Record<string, any>;
  error_message: string;
  created_at: string;
  updated_at: string;
};

export type ApprovalRequest = {
  id: string;
  workspace: string;
  meeting: string;
  workflow: string;
  job: string | null;
  action_type: string;
  title: string;
  status: 'pending' | 'approved' | 'rejected' | 'expired' | string;
  payload: Record<string, any>;
  decision_reason: string;
  resolved_by: number | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
};

export type MemoryProposal = {
  id: string;
  workspace: string;
  meeting: string;
  workflow: string;
  approval: string | null;
  fact: string;
  source: string;
  scope: string;
  sensitivity: string;
  confidence: number;
  status: 'pending' | 'approved' | 'rejected' | string;
  expires_at: string | null;
  approved_at: string | null;
  metadata: Record<string, any>;
  created_at: string;
  updated_at: string;
};

export type AgentActivity = {
  workflow: string;
  workflow_type: string;
  agent: string;
  tool_call_id: string;
  tool_name: string;
  status: string;
  current_task: string;
  confidence: number;
  output: Record<string, any>;
  requires_approval: boolean;
  updated_at: string;
};

export type SimulationOutput = {
  workflow: string;
  workflow_type: string;
  prompt: string;
  scenarios: Array<{ name: string; outcome: string; risk: string }>;
};

export type OutboxEvent = {
  id: string;
  workspace: string | null;
  aggregate_type: string;
  aggregate_id: string;
  event_type: string;
  payload: Record<string, any>;
  published_at: string | null;
  created_at: string;
  type?: string;
};

export type MeetingSnapshot = {
  meeting: Meeting;
  segments: TranscriptSegment[];
  artifacts: GeneratedArtifact[];
  jobs: JobRun[];
  decisions: MeetingDecision[];
  action_items: ActionItem[];
  summary: MeetingSummary | null;
  commands: MeetingCommand[];
  context_uploads: UploadedContext[];
  research_tasks: ResearchTask[];
  research_results: ResearchResult[];
  workflow_runs?: WorkflowRun[];
  tool_calls?: ToolCall[];
  approval_requests?: ApprovalRequest[];
  memory_proposals?: MemoryProposal[];
  agent_activity?: AgentActivity[];
  simulation_outputs?: SimulationOutput[];
  events: OutboxEvent[];
};

function csrfToken(): string {
  const match = document.cookie.match(/(?:^|; )csrftoken=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : '';
}

function idempotencyKey(prefix: string): string {
  return `${prefix}-${Date.now()}-${crypto.randomUUID?.() ?? Math.random().toString(36).slice(2)}`;
}

export class ApiError extends Error {
  status: number;
  body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = options.method?.toUpperCase() ?? 'GET';
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body && !(options.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  if (!['GET', 'HEAD', 'OPTIONS', 'TRACE'].includes(method)) headers.set('X-CSRFToken', csrfToken());

  const response = await fetch(path, {
    ...options,
    method,
    headers,
    credentials: 'include',
  });

  const text = await response.text();
  let data: any = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { detail: text };
    }
  }
  if (!response.ok) {
    const message = data?.detail ?? data?.non_field_errors?.[0] ?? Object.values(data ?? {})?.[0] ?? `Request failed: ${response.status}`;
    throw new ApiError(Array.isArray(message) ? message[0] : String(message), response.status, data);
  }
  return data as T;
}

export async function getHealth(): Promise<Health> {
  return apiFetch<Health>('/api/health/');
}

export async function getCsrf(): Promise<{ csrfToken: string }> {
  return apiFetch<{ csrfToken: string }>('/api/auth/csrf/');
}

export async function getSession(): Promise<AuthSession> {
  return apiFetch<AuthSession>('/api/auth/session/');
}

export async function login(username: string, password: string): Promise<AuthSession> {
  return apiFetch<AuthSession>('/api/auth/login/', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

export async function logout(): Promise<AuthSession> {
  return apiFetch<AuthSession>('/api/auth/logout/', { method: 'POST' });
}

export async function listWorkspaces(): Promise<Workspace[]> {
  return apiFetch<Workspace[]>('/api/workspaces/');
}

export async function createWorkspace(name: string, slug: string): Promise<Workspace> {
  return apiFetch<Workspace>('/api/workspaces/', {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey('workspace') },
    body: JSON.stringify({ name, slug }),
  });
}

export async function switchWorkspace(workspaceId: string): Promise<AuthSession> {
  return apiFetch<AuthSession>(`/api/workspaces/${workspaceId}/switch/`, { method: 'POST' });
}

export async function getAiProviderSettings(workspaceId: string): Promise<AiProviderSettings> {
  return apiFetch<AiProviderSettings>(`/api/workspaces/${workspaceId}/ai-provider/`);
}

export async function saveAiProviderSettings(workspaceId: string, payload: {
  provider: AiProviderSettings['provider'];
  model?: string;
  api_key?: string;
  enabled?: boolean;
  allowed_capabilities?: string[];
}): Promise<AiProviderSettings> {
  return apiFetch<AiProviderSettings>(`/api/workspaces/${workspaceId}/ai-provider/`, {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey('ai-provider') },
    body: JSON.stringify(payload),
  });
}

export async function testAiProvider(workspaceId: string): Promise<{ ok: boolean; credential: ProviderCredential; error?: string }> {
  return apiFetch<{ ok: boolean; credential: ProviderCredential; error?: string }>(`/api/workspaces/${workspaceId}/ai-provider/test/`, { method: 'POST' });
}

export async function deleteAiProvider(workspaceId: string): Promise<{ provider: string; credential: null }> {
  return apiFetch<{ provider: string; credential: null }>(`/api/workspaces/${workspaceId}/ai-provider/`, { method: 'DELETE' });
}

export async function listMeetings(): Promise<Meeting[]> {
  return apiFetch<Meeting[]>('/api/meetings/');
}

export async function createMeeting(title: string): Promise<Meeting> {
  return apiFetch<Meeting>('/api/meetings/', {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey('meeting') },
    body: JSON.stringify({ title }),
  });
}

export async function endMeeting(meetingId: string): Promise<Meeting> {
  return apiFetch<Meeting>(`/api/meetings/${meetingId}/end/`, {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey('meeting-end') },
  });
}

export async function getMeetingSnapshot(meetingId: string): Promise<MeetingSnapshot> {
  return apiFetch<MeetingSnapshot>(`/api/meetings/${meetingId}/snapshot/`);
}

export async function getMeetingCanvasScene(meetingId: string): Promise<CanvasScene> {
  return apiFetch<CanvasScene>(`/api/meetings/${meetingId}/canvas-scene/`);
}

export async function updateCanvasScene(sceneId: string, payload: CanvasSceneUpdatePayload): Promise<CanvasScene> {
  return apiFetch<CanvasScene>(`/api/canvas-scenes/${sceneId}/`, {
    method: 'PATCH',
    headers: { 'Idempotency-Key': idempotencyKey('canvas-scene') },
    body: JSON.stringify(payload),
  });
}

export async function createTranscriptSegment(payload: {
  meeting: string;
  speaker?: string;
  text: string;
  start_ms?: number;
  end_ms?: number;
}): Promise<TranscriptSegment> {
  return apiFetch<TranscriptSegment>('/api/transcript-segments/', {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey('segment') },
    body: JSON.stringify({ source: 'manual', ...payload }),
  });
}

export async function uploadAudioChunk(payload: {
  meeting: string;
  file: Blob;
  start_ms: number;
  end_ms: number;
  filename?: string;
}): Promise<AudioChunk> {
  const form = new FormData();
  form.append('meeting', payload.meeting);
  form.append('start_ms', String(payload.start_ms));
  form.append('end_ms', String(payload.end_ms));
  form.append('file', payload.file, payload.filename ?? `audio-${Date.now()}.webm`);
  return apiFetch<AudioChunk>('/api/audio-chunks/', {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey('audio-chunk') },
    body: form,
  });
}

export async function requestArtifact(meeting: string, kind: GeneratedArtifact['kind'], title: string): Promise<GeneratedArtifact> {
  return apiFetch<GeneratedArtifact>('/api/artifacts/', {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey('artifact') },
    body: JSON.stringify({ meeting, kind, title }),
  });
}

export async function requestMeetingCommand(meetingId: string, commandText: string): Promise<MeetingCommand> {
  return apiFetch<MeetingCommand>(`/api/meetings/${meetingId}/commands/`, {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey('command') },
    body: JSON.stringify({ command_text: commandText, source: 'typed' }),
  });
}

export async function startAgenticWorkflow(meetingId: string, workflowType: WorkflowRun['workflow_type'], prompt: string): Promise<WorkflowRun> {
  return apiFetch<WorkflowRun>(`/api/meetings/${meetingId}/agentic-workflows/`, {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey('agentic-workflow') },
    body: JSON.stringify({ workflow_type: workflowType, prompt, options: {} }),
  });
}

export async function resolveApproval(approvalId: string, decision: 'approved' | 'rejected', reason: string): Promise<ApprovalRequest> {
  return apiFetch<ApprovalRequest>(`/api/approvals/${approvalId}/resolve/`, {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey('approval') },
    body: JSON.stringify({ decision, reason }),
  });
}

export async function listCommands(meetingId: string): Promise<MeetingCommand[]> {
  return apiFetch<MeetingCommand[]>(`/api/commands/?meeting=${encodeURIComponent(meetingId)}`);
}

export async function listJobs(meetingId: string): Promise<JobRun[]> {
  return apiFetch<JobRun[]>(`/api/jobs/?meeting=${encodeURIComponent(meetingId)}`);
}

export async function listArtifacts(meetingId: string): Promise<GeneratedArtifact[]> {
  return apiFetch<GeneratedArtifact[]>(`/api/artifacts/?meeting=${encodeURIComponent(meetingId)}`);
}

export async function searchWorkspaceMemory(params: {
  q: string;
  limit?: number;
  source_types?: string[];
  meeting_id?: string;
}): Promise<WorkspaceSearchResponse> {
  const query = new URLSearchParams({ q: params.q });
  if (params.limit != null) query.set('limit', String(params.limit));
  if (params.source_types?.length) query.set('source_types', params.source_types.join(','));
  if (params.meeting_id) query.set('meeting_id', params.meeting_id);
  return apiFetch<WorkspaceSearchResponse>(`/api/context-uploads/search/?${query.toString()}`);
}

export async function completeActionItem(actionItemId: string, payload: {
  status: ActionItem['status'];
  completion_notes?: string;
}): Promise<ActionItem> {
  return apiFetch<ActionItem>(`/api/action-items/${actionItemId}/complete/`, {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey('action-item-complete') },
    body: JSON.stringify(payload),
  });
}
