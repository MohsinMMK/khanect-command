import React, { FormEvent, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Activity03Icon,
  AiBrain03Icon,
  ArrowRight02Icon,
  Database02Icon,
  File02Icon,
  InformationCircleIcon,
  LockKeyIcon,
  Logout01Icon,
  Radio01Icon,
  ServerStack01Icon,
  Shield02Icon,
  WorkflowSquare03Icon,
} from '@hugeicons/core-free-icons';
import {
  createMeeting,
  createWorkspace,
  deleteAiProvider,
  getAiProviderSettings,
  getCsrf,
  getHealth,
  getSession,
  listMeetings,
  login,
  logout,
  saveAiProviderSettings,
  switchWorkspace,
  testAiProvider,
  type AiProviderSettings,
  type AuthSession,
  type Health,
  type Meeting,
} from './api';
import { MeetingDashboard } from './components/MeetingDashboard';
import { MeetingList } from './components/MeetingList';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import './index.css';
import './styles.css';

type HugeiconGlyph = React.ComponentProps<typeof HugeiconsIcon>['icon'];

function AppIcon({ icon, size = 16, ...props }: Omit<React.ComponentProps<typeof HugeiconsIcon>, 'icon' | 'size'> & { icon: HugeiconGlyph; size?: number }) {
  return <HugeiconsIcon icon={icon} size={size} strokeWidth={1.5} {...props} />;
}

const lanes: { icon: HugeiconGlyph; label: string; value: string }[] = [
  { icon: File02Icon, label: 'Transcript', value: 'Manual transcript stream' },
  { icon: WorkflowSquare03Icon, label: 'Reliability', value: 'Snapshot + event dedupe' },
  { icon: Activity03Icon, label: 'Artifacts', value: 'Mermaid, charts, PPTX jobs' },
  { icon: Radio01Icon, label: 'Realtime', value: 'WebSocket + reconnect resync' },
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
  const [aiSettings, setAiSettings] = useState<AiProviderSettings | null>(null);
  const [aiProvider, setAiProvider] = useState<AiProviderSettings['provider']>('local_extractive');
  const [aiModel, setAiModel] = useState('');
  const [openAiKey, setOpenAiKey] = useState('');
  const [providerStatus, setProviderStatus] = useState('');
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

  async function loadAiSettings() {
    if (!session?.authenticated || !session.active_workspace) {
      setAiSettings(null);
      return;
    }
    const settings = await getAiProviderSettings(session.active_workspace.id);
    setAiSettings(settings);
    setAiProvider(settings.provider);
    setAiModel(settings.model);
    setOpenAiKey('');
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
    loadAiSettings().catch((err) => setProviderStatus(String(err)));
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

  async function submitAiProvider(event: FormEvent) {
    event.preventDefault();
    if (!session?.active_workspace) return;
    setBusy(true);
    setError('');
    setProviderStatus('');
    try {
      const next = await saveAiProviderSettings(session.active_workspace.id, {
        provider: aiProvider,
        model: aiModel,
        api_key: openAiKey || undefined,
        enabled: true,
        allowed_capabilities: ['summary'],
      });
      setAiSettings(next);
      setAiProvider(next.provider);
      setAiModel(next.model);
      setOpenAiKey('');
      setProviderStatus('AI provider saved.');
      setSession((current) => current ? { ...current, active_workspace: next.workspace, workspaces: current.workspaces.map((workspace) => workspace.id === next.workspace.id ? next.workspace : workspace) } : current);
    } catch (err) {
      setProviderStatus(String(err));
    } finally {
      setBusy(false);
    }
  }

  async function testOpenAiProvider() {
    if (!session?.active_workspace) return;
    setBusy(true);
    setProviderStatus('');
    try {
      await testAiProvider(session.active_workspace.id);
      await loadAiSettings();
      setProviderStatus('OpenAI key validated.');
    } catch (err) {
      await loadAiSettings().catch(() => undefined);
      setProviderStatus(String(err));
    } finally {
      setBusy(false);
    }
  }

  async function removeOpenAiProvider() {
    if (!session?.active_workspace) return;
    setBusy(true);
    setProviderStatus('');
    try {
      await deleteAiProvider(session.active_workspace.id);
      await loadAiSettings();
      setProviderStatus('OpenAI key removed. Local provider selected.');
    } catch (err) {
      setProviderStatus(String(err));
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
    <main className={authenticated ? 'mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-6 bg-background p-6 text-foreground' : 'public-shell'}>
      {!authenticated && (
        <nav className="public-nav" aria-label="Khanect Command navigation">
          <a className="public-brand" href="https://khanect.com/" aria-label="Khanect home">
            <span className="brand-mark">KC</span>
            <span>KHANECT COMMAND</span>
          </a>
          <div className="public-nav-links">
            <a href="#systems">SYSTEMS</a>
            <a href="#process">PROCESS</a>
            <a href="#access">ACCESS</a>
          </div>
          <button type="button" className="nav-cta" onClick={() => setShowLogin(true)}>SIGN IN</button>
        </nav>
      )}

      <section className={authenticated ? 'flex items-center justify-between gap-4' : 'hero'}>
        {authenticated ? (
          <>
            <div className="flex flex-1 flex-col gap-2">
              <p className="text-sm text-muted-foreground">Khanect Command</p>
              <h1 className="font-heading text-3xl font-medium tracking-tight">Meeting AI workspace</h1>
              <p className="text-muted-foreground">Run meetings with workspace-scoped transcript, activity, jobs, and artifacts.</p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="font-mono" data-state={apiState}>
                <AppIcon icon={ServerStack01Icon} data-icon="inline-start" />
                API: {health?.status ?? (error ? 'check failed' : 'checking')}
              </Badge>
              {session?.user && (
                <Button variant="ghost" size="sm" onClick={submitLogout} disabled={busy}>
                  <AppIcon icon={Logout01Icon} data-icon="inline-start" /> Logout {session.user.username}
                </Button>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="hero-copy">
              <span className="eyebrow">Private Beta</span>
              <h1>MEETING OPERATIONS, TURNED INTO COMMAND DATA.</h1>
              <p className="lede">Khanect Command captures decisions, transcripts, action items, artifacts, and follow-up work in one controlled workspace for teams that need meeting memory with operational discipline.</p>
              <div className="hero-actions">
                <button type="button" className="primary-cta" onClick={() => setShowLogin(true)}>
                  PRIVATE BETA SIGN IN <AppIcon icon={ArrowRight02Icon} />
                </button>
                <a className="secondary-cta" href="mailto:hello@khanect.com?subject=Khanect%20Command%20beta%20access">REQUEST ACCESS</a>
              </div>
              <div className="hero-stats" aria-label="Beta system facts">
                <div><strong>5–10s</strong><span>CPU chunk cadence</span></div>
                <div><strong>0</strong><span>Public app ports</span></div>
                <div><strong>403</strong><span>Status endpoint blocked</span></div>
              </div>
            </div>
            <div className="nexus-panel" aria-hidden="true">
              <div className="nexus-grid" />
              <div className="nexus-core" />
              <div className="nexus-wire one" />
              <div className="nexus-wire two" />
              <span className="nexus-dot dot-a" />
              <span className="nexus-dot dot-b" />
              <span className="nexus-dot dot-c" />
            </div>
          </>
        )}
      </section>

      {authenticated ? (
        <>
          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-3">
                  <Avatar className="h-8 w-8">
                    <AvatarFallback className="text-xs font-semibold">{session?.user?.username?.[0]?.toUpperCase() ?? 'U'}</AvatarFallback>
                  </Avatar>
                  <div>
                    <CardTitle>Signed in</CardTitle>
                    <CardDescription>{session?.user?.username} {session?.user?.email ? `· ${session.user.email}` : ''}</CardDescription>
                  </div>
                </div>
              </CardHeader>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Active workspace</CardTitle>
                <CardDescription>Choose where meeting data writes.</CardDescription>
              </CardHeader>
              <CardContent>
                <Select value={activeWorkspaceId || undefined} onValueChange={(value) => value && changeWorkspace(value)} disabled={busy || !session?.workspaces.length}>
                  <SelectTrigger className="w-full" aria-label="Active workspace">
                    <SelectValue placeholder="No workspace selected" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {session?.workspaces.map((workspace) => (
                        <SelectItem value={workspace.id} key={workspace.id}>{workspace.name}</SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Create workspace</CardTitle>
                <CardDescription>Create and switch to new workspace.</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={submitWorkspace}>
                  <FieldGroup>
                    <Field>
                      <FieldLabel htmlFor="workspace-name">Name</FieldLabel>
                      <Input id="workspace-name" value={workspaceName} onChange={(event) => setWorkspaceName(event.target.value)} required />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="workspace-slug">Slug</FieldLabel>
                      <Input id="workspace-slug" value={workspaceSlug} placeholder={generatedSlug || 'my-workspace'} onChange={(event) => setWorkspaceSlug(slugify(event.target.value))} />
                      <FieldDescription>Leave blank to use generated slug.</FieldDescription>
                    </Field>
                    <Button type="submit" disabled={busy || !workspaceName.trim()}>Create and switch</Button>
                  </FieldGroup>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>AI provider</CardTitle>
                <CardDescription>Workspace key, encrypted server-side.</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={submitAiProvider}>
                  <FieldGroup>
                    <Field>
                      <FieldLabel>Provider</FieldLabel>
                      <Select value={aiProvider} onValueChange={(value) => setAiProvider(value as AiProviderSettings['provider'])} disabled={busy || !session?.active_workspace}>
                        <SelectTrigger className="w-full" aria-label="AI provider">
                          <SelectValue placeholder="AI provider" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            <SelectItem value="local_extractive">Local extractive</SelectItem>
                            <SelectItem value="ollama">Ollama</SelectItem>
                            <SelectItem value="openai">OpenAI BYOK</SelectItem>
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="ai-model">Model</FieldLabel>
                      <Input id="ai-model" value={aiModel} placeholder={aiSettings?.model_choices?.[0] ?? 'gpt-4o-mini'} onChange={(event) => setAiModel(event.target.value)} disabled={busy || aiProvider !== 'openai'} />
                      <FieldDescription>{aiSettings?.model_choices?.length ? `Curated: ${aiSettings.model_choices.join(', ')}. Custom allowed.` : 'Custom OpenAI model ID allowed.'}</FieldDescription>
                    </Field>
                    {aiProvider === 'openai' && (
                      <Field>
                        <FieldLabel htmlFor="openai-key">OpenAI API key</FieldLabel>
                        <Input id="openai-key" type="password" autoComplete="off" value={openAiKey} placeholder={aiSettings?.credential?.configured ? `Stored key ending ${aiSettings.credential.secret_last4}` : 'sk-...'} onChange={(event) => setOpenAiKey(event.target.value)} disabled={busy} />
                        <FieldDescription>Write-only. Stored encrypted. Requests use store=false.</FieldDescription>
                      </Field>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <Button type="submit" disabled={busy || !session?.active_workspace}>Save</Button>
                      <Button type="button" variant="outline" onClick={testOpenAiProvider} disabled={busy || aiProvider !== 'openai' || !aiSettings?.credential?.configured}>Test</Button>
                      <Button type="button" variant="ghost" onClick={removeOpenAiProvider} disabled={busy || !aiSettings?.credential?.configured}>Remove</Button>
                    </div>
                    <p className="text-sm text-muted-foreground" role="status">
                      {providerStatus || (aiSettings?.credential?.configured ? `OpenAI configured · ${aiSettings.credential.last_validation_status || 'untested'}` : 'No OpenAI key configured.')}
                    </p>
                  </FieldGroup>
                </form>
              </CardContent>
            </Card>
          </section>

          {session?.active_workspace ? (
            <section className="grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
              <MeetingList meetings={meetings} selectedMeetingId={selectedMeetingId} busy={busy} onCreate={addMeeting} onSelect={setSelectedMeetingId} />
              {selectedMeetingId ? (
                <MeetingDashboard key={selectedMeetingId} meetingId={selectedMeetingId} onMeetingUpdated={updateMeeting} busy={busy} />
              ) : (
                <Card>
                  <CardContent>
                    <Empty>
                      <EmptyHeader>
                        <EmptyTitle>No meeting selected</EmptyTitle>
                        <EmptyDescription>Create a meeting to start transcript and artifact workflow.</EmptyDescription>
                      </EmptyHeader>
                    </Empty>
                  </CardContent>
                </Card>
              )}
            </section>
          ) : (
            <Card>
              <CardContent>
                <Empty>
                  <EmptyMedia variant="icon">
                    <AppIcon icon={InformationCircleIcon} />
                  </EmptyMedia>
                  <EmptyHeader>
                    <EmptyTitle>No workspace selected</EmptyTitle>
                    <EmptyDescription>Create or switch to a workspace above to start capturing meetings.</EmptyDescription>
                  </EmptyHeader>
                </Empty>
              </CardContent>
            </Card>
          )}
        </>
      ) : (
        <>
          <section id="systems" className="section-header">
            <div>
              <span className="section-kicker">What it controls</span>
              <h2>COMMAND SYSTEMS</h2>
            </div>
            <span className="section-count">01—03</span>
          </section>

          <section className="landing-grid" aria-label="Khanect Command capabilities">
            <article className="landing-card index-card">
              <span>01</span>
              <h2>MEETING MEMORY</h2>
              <p>Transcript chunks, decisions, action items, summaries, commands, and artifacts stay tied to server-validated workspaces.</p>
            </article>
            <article className="landing-card dark-card">
              <AppIcon icon={AiBrain03Icon} size={32} />
              <h2>HONEST AI STATE</h2>
              <p>Provider status is explicit. CPU-safe beta mode avoids fake latency promises and keeps degraded states visible.</p>
            </article>
            <article className="landing-card">
              <AppIcon icon={Shield02Icon} size={32} />
              <h2>RELIABILITY FIRST</h2>
              <p>Idempotency keys, durable snapshots, Celery queues, outbox events, and reconnect-safe workflows reduce meeting-data loss.</p>
            </article>
          </section>

          <section id="process" className="process-block">
            <aside>
              <span className="section-kicker">How it works</span>
              <h2>FROM CALL TO COMMAND</h2>
              <p>No voice-agent fantasy. CPU-safe capture, durable events, async jobs, and honest UI.</p>
            </aside>
            <div className="process-steps">
              {[
                ['01', 'CAPTURE', 'Record structured meeting data and transcript chunks into the active workspace.'],
                ['02', 'PROCESS', 'Run summaries, commands, artifacts, and provider calls through controlled async queues.'],
                ['03', 'RESYNC', 'Reconnect from REST snapshots and replay only what changed.'],
              ].map(([num, label, text]) => (
                <article key={num}>
                  <strong>{num}</strong>
                  <div>
                    <h3>{label}</h3>
                    <p>{text}</p>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section id="access" className="landing-split">
            <div>
              <p className="section-kicker">Start a project</p>
              <h2>PRIVATE BETA ACCESS</h2>
              <p>Command is live at command.khanect.com as an invite-only beta. Existing beta users can sign in. New teams can request access.</p>
            </div>
            <form className={`auth-card ${showLogin ? 'is-visible' : ''}`} onSubmit={submitLogin}>
              <AppIcon icon={LockKeyIcon} size={28} />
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

      {authenticated && session?.active_workspace && (
        <>
          <section className="grid gap-4 md:grid-cols-4" aria-label="Workflow lanes">
            {lanes.map(({ icon, label, value }) => (
              <Card key={label}>
                <CardContent className="flex items-center gap-3">
                  <AppIcon icon={icon} size={24} />
                  <div className="flex flex-col gap-1">
                    <CardTitle>{label}</CardTitle>
                    <CardDescription>{value}</CardDescription>
                  </div>
                </CardContent>
              </Card>
            ))}
          </section>

          <Card>
            <CardContent className="flex items-center gap-3">
              <AppIcon icon={Database02Icon} size={22} />
              <div className="flex flex-col gap-1">
                <CardTitle>Beta runtime boundary</CardTitle>
                <CardDescription>Dashboard uses durable REST snapshots plus best-effort WebSocket events. Provider state stays honest.</CardDescription>
                {error && <p className="text-destructive">{error}</p>}
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </main>
  );
}

createRoot(document.getElementById('root')!).render(
  <TooltipProvider>
    <App />
  </TooltipProvider>
);
