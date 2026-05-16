import React, { FormEvent, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Activity, ArrowRight, BrainCircuit, Database, FileText, LockKeyhole, LogOut, RadioTower, ServerCog, ShieldCheck, UserCircle, Workflow } from 'lucide-react';
import {
  createMeeting,
  createWorkspace,
  getCsrf,
  getHealth,
  getSession,
  listMeetings,
  login,
  logout,
  switchWorkspace,
  type AuthSession,
  type Health,
  type Meeting,
} from './api';
import { MeetingDashboard } from './components/MeetingDashboard';
import { MeetingList } from './components/MeetingList';
import './styles.css';

const lanes = [
  { icon: FileText, label: 'Transcript', value: 'Manual transcript stream' },
  { icon: Workflow, label: 'Reliability', value: 'Snapshot + event dedupe' },
  { icon: Activity, label: 'Artifacts', value: 'Mermaid, charts, PPTX jobs' },
  { icon: RadioTower, label: 'Realtime', value: 'WebSocket + reconnect resync' },
];

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
}

function App() {
  const [health, setHealth] = useState<Health | null>(null);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [selectedMeetingId, setSelectedMeetingId] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [workspaceName, setWorkspaceName] = useState('');
  const [workspaceSlug, setWorkspaceSlug] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showLogin, setShowLogin] = useState(false);

  const authenticated = Boolean(session?.authenticated);
  const activeWorkspaceId = session?.active_workspace?.id ?? '';
  const apiState = health?.status ?? (error ? 'degraded' : 'pending');
  const generatedSlug = useMemo(() => slugify(workspaceName), [workspaceName]);

  async function loadMeetings() {
    if (!session?.authenticated || !session.active_workspace) {
      setMeetings([]);
      setSelectedMeetingId('');
      return;
    }
    const items = await listMeetings();
    setMeetings(items);
    setSelectedMeetingId((current) => (current && items.some((meeting) => meeting.id === current) ? current : items[0]?.id ?? ''));
  }

  useEffect(() => {
    Promise.all([getCsrf(), getHealth(), getSession()])
      .then(([, healthResult, sessionResult]) => {
        setHealth(healthResult);
        setSession(sessionResult);
      })
      .catch((err) => setError(String(err)));
  }, []);

  useEffect(() => {
    loadMeetings().catch((err) => setError(String(err)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authenticated, activeWorkspaceId]);

  async function submitLogin(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      setSession(await login(username, password));
      setPassword('');
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
    }
  }

  async function submitLogout() {
    setBusy(true);
    setError('');
    try {
      setSession(await logout());
      setMeetings([]);
      setSelectedMeetingId('');
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
    }
  }

  async function submitWorkspace(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const workspace = await createWorkspace(workspaceName, workspaceSlug || generatedSlug);
      const nextSession = await switchWorkspace(workspace.id);
      setSession(nextSession);
      setWorkspaceName('');
      setWorkspaceSlug('');
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
    }
  }

  async function changeWorkspace(workspaceId: string) {
    if (!workspaceId) return;
    setBusy(true);
    setError('');
    try {
      setSession(await switchWorkspace(workspaceId));
      setSelectedMeetingId('');
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
    }
  }

  async function addMeeting(title: string) {
    setBusy(true);
    setError('');
    try {
      const meeting = await createMeeting(title);
      setMeetings((items) => [meeting, ...items.filter((item) => item.id !== meeting.id)]);
      setSelectedMeetingId(meeting.id);
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
    }
  }

  function updateMeeting(updated: Meeting) {
    setMeetings((items) => items.map((meeting) => (meeting.id === updated.id ? updated : meeting)));
  }

  return (
    <main className={`shell ${authenticated ? 'app-shell' : 'public-shell'}`}>
      <section className="hero">
        <p className="eyebrow">Khanect Command</p>
        <div className="hero-row">
          <div>
            <h1>{authenticated ? 'Meeting AI workspace' : 'AI command center for meeting work.'}</h1>
            <p className="lede">
              {authenticated
                ? 'Run meetings with workspace-scoped transcript, activity, jobs, and artifacts.'
                : 'Capture decisions, action items, transcripts, artifacts, and follow-up work in one operator-grade workspace.'}
            </p>
            {!authenticated && (
              <div className="hero-actions">
                <button type="button" className="primary-cta" onClick={() => setShowLogin(true)}>
                  Private beta sign in <ArrowRight size={18} />
                </button>
                <a className="secondary-cta" href="mailto:hello@khanect.com?subject=Khanect%20Command%20beta%20access">Request access</a>
              </div>
            )}
          </div>
          <div className="status-stack">
            <div className="status-pill" data-state={apiState}>
              <ServerCog size={18} />
              API: {health?.status ?? (error ? 'check failed' : 'checking')}
            </div>
            {authenticated && session?.user && (
              <button className="ghost-button" onClick={submitLogout} disabled={busy}>
                <LogOut size={16} /> Logout {session.user.username}
              </button>
            )}
          </div>
        </div>
      </section>

      {authenticated ? (
        <>
          <section className="workspace-layout">
            <article className="panel vertical">
              <UserCircle size={24} />
              <div>
                <h2>Signed in</h2>
                <p>{session?.user?.username} {session?.user?.email ? `• ${session.user.email}` : ''}</p>
              </div>
            </article>

            <article className="panel vertical">
              <h2>Active workspace</h2>
              <select value={activeWorkspaceId} onChange={(event) => changeWorkspace(event.target.value)} disabled={busy}>
                <option value="">No workspace selected</option>
                {session?.workspaces.map((workspace) => (
                  <option value={workspace.id} key={workspace.id}>{workspace.name}</option>
                ))}
              </select>
              <p>Meeting data writes to this server-validated workspace.</p>
            </article>

            <form className="panel vertical" onSubmit={submitWorkspace}>
              <h2>Create workspace</h2>
              <label>
                Name
                <input value={workspaceName} onChange={(event) => setWorkspaceName(event.target.value)} required />
              </label>
              <label>
                Slug
                <input value={workspaceSlug} placeholder={generatedSlug || 'my-workspace'} onChange={(event) => setWorkspaceSlug(slugify(event.target.value))} />
              </label>
              <button type="submit" disabled={busy || !workspaceName.trim()}>Create and switch</button>
            </form>
          </section>

          {session?.active_workspace ? (
            <section className="meeting-layout">
              <MeetingList meetings={meetings} selectedMeetingId={selectedMeetingId} busy={busy} onCreate={addMeeting} onSelect={setSelectedMeetingId} />
              {selectedMeetingId ? (
                <MeetingDashboard key={selectedMeetingId} meetingId={selectedMeetingId} onMeetingUpdated={updateMeeting} busy={busy} />
              ) : (
                <section className="dashboard-card empty-state"><h2>No meeting selected</h2><p>Create a meeting to start transcript and artifact workflow.</p></section>
              )}
            </section>
          ) : (
            <section className="dashboard-card empty-state"><h2>No workspace selected</h2><p>Create or switch to a workspace before creating meetings.</p></section>
          )}
        </>
      ) : (
        <>
          <section className="landing-grid" aria-label="Khanect Command capabilities">
            <article className="landing-card index-card">
              <span>01</span>
              <h2>Meetings become operating data.</h2>
              <p>Transcript chunks, decisions, action items, context uploads, jobs, and artifacts stay tied to the right workspace.</p>
            </article>
            <article className="landing-card dark-card">
              <BrainCircuit size={32} />
              <h2>AI stays honest.</h2>
              <p>Provider status is explicit. CPU-safe beta mode avoids fake latency promises and keeps degraded states visible.</p>
            </article>
            <article className="landing-card">
              <ShieldCheck size={32} />
              <h2>Built for reliability first.</h2>
              <p>Idempotency keys, durable snapshots, Celery queues, outbox events, and reconnect-safe workflows reduce meeting-data loss.</p>
            </article>
          </section>

          <section className="landing-split">
            <div>
              <p className="section-kicker">Private beta</p>
              <h2>Command work after every call.</h2>
              <p>Use Khanect Command as a controlled meeting cockpit: create workspaces, run meetings, collect transcripts, preview artifacts, and turn discussion into follow-through.</p>
            </div>
            <form className={`auth-card ${showLogin ? 'is-visible' : ''}`} onSubmit={submitLogin}>
              <LockKeyhole size={28} />
              <h2>Beta sign in</h2>
              <p>Access is invite-only. Use a Khanect-issued account.</p>
              <label>
                Username
                <input value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" required />
              </label>
              <label>
                Password
                <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required />
              </label>
              <button type="submit" disabled={busy}>Sign in</button>
            </form>
          </section>
        </>
      )}

      <section className="grid" aria-label="Workflow lanes">
        {lanes.map(({ icon: Icon, label, value }) => (
          <article className="card" key={label}>
            <Icon size={24} />
            <div>
              <h2>{label}</h2>
              <p>{value}</p>
            </div>
          </article>
        ))}
      </section>

      <section className="panel">
        <Database size={22} />
        <div>
          <h2>Phase 12 boundary</h2>
          <p>Dashboard uses durable REST snapshots plus best-effort local WebSocket events. No real AI providers in this phase.</p>
          {error && <p className="error">{error}</p>}
        </div>
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
