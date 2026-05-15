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

function csrfToken(): string {
  const match = document.cookie.match(/(?:^|; )csrftoken=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : '';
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
    const message = data?.detail ?? data?.non_field_errors?.[0] ?? `Request failed: ${response.status}`;
    throw new Error(message);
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
    body: JSON.stringify({ name, slug }),
  });
}

export async function switchWorkspace(workspaceId: string): Promise<AuthSession> {
  return apiFetch<AuthSession>(`/api/workspaces/${workspaceId}/switch/`, { method: 'POST' });
}
