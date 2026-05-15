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
  created_at: string;
  updated_at?: string;
};

export type AuthSession = {
  authenticated: boolean;
  user: User | null;
  active_workspace: Workspace | null;
  workspaces: Workspace[];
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

export type GeneratedArtifact = {
  id: string;
  workspace: string;
  meeting: string;
  kind: 'mermaid' | 'chart' | 'pptx';
  title: string;
  status: string;
  content_json: Record<string, unknown>;
  file_path: string;
  error_message: string;
  created_at: string;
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
  events: OutboxEvent[];
};

function csrfToken(): string {
  const match = document.cookie.match(/(?:^|; )csrftoken=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : '';
}

function idempotencyKey(prefix: string): string {
  return `${prefix}-${Date.now()}-${crypto.randomUUID?.() ?? Math.random().toString(36).slice(2)}`;
}

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = options.method?.toUpperCase() ?? 'GET';
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) headers.set('Content-Type', 'application/json');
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
    throw new Error(Array.isArray(message) ? message[0] : String(message));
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

export async function requestArtifact(meeting: string, kind: GeneratedArtifact['kind'], title: string): Promise<GeneratedArtifact> {
  return apiFetch<GeneratedArtifact>('/api/artifacts/', {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey('artifact') },
    body: JSON.stringify({ meeting, kind, title }),
  });
}

export async function listJobs(meetingId: string): Promise<JobRun[]> {
  return apiFetch<JobRun[]>(`/api/jobs/?meeting=${encodeURIComponent(meetingId)}`);
}

export async function listArtifacts(meetingId: string): Promise<GeneratedArtifact[]> {
  return apiFetch<GeneratedArtifact[]>(`/api/artifacts/?meeting=${encodeURIComponent(meetingId)}`);
}
