import React, { FormEvent, Suspense, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Activity03Icon,
  Add02Icon,
  AiBrain01Icon,
  AiBrain03Icon,
  AiSettingIcon,
  AlertDiamondIcon,
  ArrowRight02Icon,
  Calendar01Icon,
  Cancel01Icon,
  CheckmarkCircle01Icon,
  CommandIcon,
  Database02Icon,
  Delete02Icon,
  File02Icon,
  HelpCircleIcon,
  Home01Icon,
  InformationCircleIcon,
  Loading03Icon,
  LockKeyIcon,
  Logout01Icon,
  Mail01Icon,
  Presentation01Icon,
  Radio01Icon,
  Search02Icon,
  ServerStack01Icon,
  Settings01Icon,
  Shield02Icon,
  Task01Icon,
  TextIcon,
  TimeQuarterPassIcon,
  UserIcon,
  UserGroupIcon,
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
import type { CanvasMeetingContext } from './canvas';
import { GlobalMemorySearch } from './components/GlobalMemorySearch';
import { MeetingDashboard } from './components/MeetingDashboard';
import { MeetingList } from './components/MeetingList';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandShortcut } from '@/components/ui/command';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarInset, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarRail, SidebarSeparator, SidebarTrigger } from '@/components/ui/sidebar';
import { Toaster } from '@/components/ui/sonner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { toast } from 'sonner';
import './index.css';
import './styles.css';

const KhanectCanvasWorkspace = React.lazy(() =>
  import('./canvas').then(({ KhanectCanvasWorkspace }) => ({ default: KhanectCanvasWorkspace }))
);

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

const appTabs = ['start', 'meetings', 'canvas', 'settings', 'help'] as const;
type AppTab = (typeof appTabs)[number];
type StandardAppTab = Exclude<AppTab, 'canvas'>;

function readInitialAppTab(): AppTab {
  if (typeof window === 'undefined') return 'start';
  const value = window.location.hash.replace(/^#\/?/, '').split('/')[0];
  return appTabs.includes(value as AppTab) ? (value as AppTab) : 'start';
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
}

export function App() {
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
  const [activeTab, setActiveTab] = useState<AppTab>(() => readInitialAppTab());
  const [lastStandardTab, setLastStandardTab] = useState<StandardAppTab>('start');
  const [commandOpen, setCommandOpen] = useState(false);
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [meetingRefreshNonce, setMeetingRefreshNonce] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showLogin, setShowLogin] = useState(false);

  const authenticated = Boolean(session?.authenticated);
  const activeWorkspaceId = session?.active_workspace?.id ?? '';
  const apiState = health?.status ?? (error ? 'degraded' : 'pending');
  const generatedSlug = useMemo(() => slugify(workspaceName), [workspaceName]);
  const selectedMeeting = meetings.find((meeting) => meeting.id === selectedMeetingId) ?? null;
  const workspaceReady = Boolean(session?.active_workspace);
  const providerReady = aiProvider !== 'openai' || Boolean(aiSettings?.credential?.configured);
  const meetingReady = Boolean(selectedMeetingId);
  const setupScore = [workspaceReady, providerReady, meetingReady].filter(Boolean).length;
  const setupProgress = Math.round((setupScore / 3) * 100);
  const meetingDashboardKey = selectedMeetingId ? `${selectedMeetingId}:${meetingRefreshNonce}` : '';
  const providerLabel = aiProvider === 'openai' ? 'OpenAI BYOK' : aiProvider === 'ollama' ? 'Ollama' : 'Local extractive';
  const selectedCanvasMeeting: CanvasMeetingContext | undefined = selectedMeeting
    ? {
        id: selectedMeeting.id,
        title: selectedMeeting.title,
        status: selectedMeeting.status,
        startedAt: selectedMeeting.started_at,
      }
    : undefined;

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

  useEffect(() => {
    if (!authenticated) return;
    const syncFromHash = () => setActiveTab(readInitialAppTab());
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, [authenticated]);

  useEffect(() => {
    if (!authenticated) return;
    const target = `#/${activeTab}`;
    if (window.location.hash !== target) window.history.pushState(null, '', target);
  }, [activeTab, authenticated]);

  useEffect(() => {
    if (!authenticated) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCommandOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [authenticated]);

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
      goTo('meetings');
      toast('Workspace created. Next: create a meeting.');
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
      toast('AI provider saved.');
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
      toast('OpenAI key validated.');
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
      toast('OpenAI key removed. Local provider selected.');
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
      goTo('meetings');
      toast('Meeting created. Next: paste transcript text.');
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
    }
  }

  function updateMeeting(updated: Meeting) {
    setMeetings((items) => items.map((meeting) => (meeting.id === updated.id ? updated : meeting)));
  }

  function goTo(tab: AppTab) {
    if (tab !== 'canvas') setLastStandardTab(tab);
    setActiveTab(tab);
    setCommandOpen(false);
  }

  function openMeetingFromGlobalSearch(meetingId: string) {
    setSelectedMeetingId(meetingId);
    setGlobalSearchOpen(false);
    goTo('meetings');
  }

  function refreshCurrentMeetingFromGlobalSearch(meetingId: string) {
    if (meetingId !== selectedMeetingId) return;
    setMeetingRefreshNonce((current) => current + 1);
  }

  function openMeetingCanvas(meeting: Meeting) {
    setSelectedMeetingId(meeting.id);
    goTo('canvas');
  }

  function openCanvasScene(_sceneId: string) {
    goTo('canvas');
  }

  if (authenticated) {
    if (activeTab === 'canvas') {
      return (
        <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground"><HugeiconsIcon icon={Loading03Icon} size={16} className="mr-2 animate-spin" /> Loading canvas…</div>}>
          <KhanectCanvasWorkspace meeting={selectedCanvasMeeting} onBack={() => goTo(lastStandardTab)} onOpenMeetings={() => goTo('meetings')} />
        </Suspense>
      );
    }

    const pageTitle = activeTab === 'meetings' ? 'Meetings' : activeTab === 'settings' ? 'Settings' : activeTab === 'help' ? 'Help' : 'Dashboard';
    const pageDescription = activeTab === 'meetings' ? 'Create meeting, paste transcript, generate summary, and search memory.' : activeTab === 'settings' ? 'Manage team space and AI settings.' : activeTab === 'help' ? 'Understand where each product area lives.' : 'Overview of what to do next.';
    const navItems: { id: AppTab; label: string; icon: HugeiconGlyph; description: string }[] = [
      { id: 'start', label: 'Dashboard', icon: Activity03Icon, description: 'Start and overview' },
      { id: 'meetings', label: 'Meetings', icon: File02Icon, description: 'Transcript and outputs' },
      { id: 'canvas', label: 'Canvas', icon: WorkflowSquare03Icon, description: 'Standalone artifact workspace' },
      { id: 'settings', label: 'Settings', icon: Shield02Icon, description: 'Workspace and AI' },
      { id: 'help', label: 'Help', icon: InformationCircleIcon, description: 'Product map' },
    ];

    const setupPanel = (
      <Tabs defaultValue="team" className="gap-4">
        <TabsList>
          <TabsTrigger value="team"><HugeiconsIcon icon={UserGroupIcon} size={16} /> Team space</TabsTrigger>
          <TabsTrigger value="ai"><HugeiconsIcon icon={AiBrain01Icon} size={16} /> AI</TabsTrigger>
          <TabsTrigger value="account"><HugeiconsIcon icon={UserIcon} size={16} /> Account</TabsTrigger>
          <TabsTrigger value="system"><HugeiconsIcon icon={Settings01Icon} size={16} /> System</TabsTrigger>
        </TabsList>

        <TabsContent value="team">
          <section className="grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <Card>
              <CardHeader>
                <CardTitle>Team space</CardTitle>
                <CardDescription>Meeting memory writes here. Choose current team or create a new one.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <FieldGroup>
                  <Field>
                    <FieldLabel>Current team space</FieldLabel>
                    <Select value={activeWorkspaceId || undefined} onValueChange={(value) => value && changeWorkspace(value)} disabled={busy || !session?.workspaces.length}>
                      <SelectTrigger className="w-full" aria-label="Active workspace">
                        <SelectValue placeholder="No team space selected" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          {session?.workspaces.map((workspace) => (
                            <SelectItem value={workspace.id} key={workspace.id}><HugeiconsIcon icon={Database02Icon} size={16} /> {workspace.name}</SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                    <FieldDescription>{session?.workspaces.length ?? 0} team spaces available.</FieldDescription>
                  </Field>
                </FieldGroup>
                <Separator />
                <form onSubmit={submitWorkspace}>
                  <FieldGroup>
                    <Field>
                      <FieldLabel htmlFor="workspace-name-shell"><span className="inline-flex items-center gap-1.5"><HugeiconsIcon icon={Database02Icon} size={14} /> New team space</span></FieldLabel>
                      <Input id="workspace-name-shell" value={workspaceName} onChange={(event) => setWorkspaceName(event.target.value)} required />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="workspace-slug-shell"><span className="inline-flex items-center gap-1.5"><HugeiconsIcon icon={TextIcon} size={14} /> Slug</span></FieldLabel>
                      <Input id="workspace-slug-shell" value={workspaceSlug} placeholder={generatedSlug || 'my-workspace'} onChange={(event) => setWorkspaceSlug(slugify(event.target.value))} />
                      <FieldDescription>Leave blank to auto-generate.</FieldDescription>
                    </Field>
                    <Button type="submit" disabled={busy || !workspaceName.trim()}><HugeiconsIcon icon={Add02Icon} size={16} /> Create team space</Button>
                  </FieldGroup>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle><span className="inline-flex items-center gap-2"><HugeiconsIcon icon={InformationCircleIcon} size={18} /> How team space works</span></CardTitle>
                <CardDescription>Use one space per company, project, or client.</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader><TableRow><TableHead><span className="inline-flex items-center gap-1"><HugeiconsIcon icon={File02Icon} size={14} /> Contains</span></TableHead><TableHead><span className="inline-flex items-center gap-1"><HugeiconsIcon icon={InformationCircleIcon} size={14} /> Meaning</span></TableHead></TableRow></TableHeader>
                  <TableBody>
                    <TableRow><TableCell>Meetings</TableCell><TableCell>All transcript, summaries, actions, outputs.</TableCell></TableRow>
                    <TableRow><TableCell>AI settings</TableCell><TableCell>Local/OpenAI choice and encrypted workspace key.</TableCell></TableRow>
                    <TableRow><TableCell>Memory</TableCell><TableCell>Top-bar search scans active workspace. Meeting tab search stays scoped to current meeting snapshot.</TableCell></TableRow>
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </section>
        </TabsContent>

        <TabsContent value="ai">
          <Card>
            <CardHeader>
                <CardTitle><span className="inline-flex items-center gap-2"><HugeiconsIcon icon={AiBrain01Icon} size={18} /> AI settings</span></CardTitle>
              <CardDescription>Start local. Add OpenAI BYOK only when you want higher quality summaries.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={submitAiProvider}>
                <FieldGroup>
                  <Field>
                    <FieldLabel>AI mode</FieldLabel>
                    <ToggleGroup value={[aiProvider]} onValueChange={(value) => value[0] && setAiProvider(value[0] as AiProviderSettings['provider'])} variant="outline" className="flex-wrap" disabled={busy || !session?.active_workspace}>
                      <ToggleGroupItem value="local_extractive">Local</ToggleGroupItem>
                      <ToggleGroupItem value="ollama">Ollama</ToggleGroupItem>
                      <ToggleGroupItem value="openai">OpenAI BYOK</ToggleGroupItem>
                    </ToggleGroup>
                    <FieldDescription>Local = no API key. OpenAI BYOK = encrypted workspace key, no plaintext returned.</FieldDescription>
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="ai-model-shell"><span className="inline-flex items-center gap-1.5"><HugeiconsIcon icon={AiBrain01Icon} size={14} /> OpenAI model</span></FieldLabel>
                    <Input id="ai-model-shell" value={aiModel} placeholder={aiSettings?.model_choices?.[0] ?? 'gpt-4o-mini'} onChange={(event) => setAiModel(event.target.value)} disabled={busy || aiProvider !== 'openai'} />
                    <FieldDescription>{aiSettings?.model_choices?.length ? `Suggested: ${aiSettings.model_choices.join(', ')}` : 'Custom model ID allowed.'}</FieldDescription>
                  </Field>
                  {aiProvider === 'openai' && (
                    <Field>
                      <FieldLabel htmlFor="openai-key-shell"><span className="inline-flex items-center gap-1.5"><HugeiconsIcon icon={LockKeyIcon} size={14} /> OpenAI API key</span></FieldLabel>
                      <Input id="openai-key-shell" type="password" autoComplete="off" value={openAiKey} placeholder={aiSettings?.credential?.configured ? `Stored key ending ${aiSettings.credential.secret_last4}` : 'sk-...'} onChange={(event) => setOpenAiKey(event.target.value)} disabled={busy} />
                      <FieldDescription>Write-only. Stored encrypted. Requests use store=false.</FieldDescription>
                    </Field>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button type="submit" disabled={busy || !session?.active_workspace}><HugeiconsIcon icon={CheckmarkCircle01Icon} size={16} /> Save AI settings</Button>
                    <Button type="button" variant="outline" onClick={testOpenAiProvider} disabled={busy || aiProvider !== 'openai' || !aiSettings?.credential?.configured}><HugeiconsIcon icon={AiSettingIcon} size={16} /> Test key</Button>
                    <Button type="button" variant="ghost" onClick={removeOpenAiProvider} disabled={busy || !aiSettings?.credential?.configured}><HugeiconsIcon icon={Delete02Icon} size={16} /> Remove key</Button>
                  </div>
                  <p className="text-sm text-muted-foreground" role="status">
                    {providerStatus || (aiSettings?.credential?.configured ? `OpenAI configured · ${aiSettings.credential.last_validation_status || 'untested'}` : 'No OpenAI key configured.')}
                  </p>
                </FieldGroup>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="account">
          <section className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Account</CardTitle>
                <CardDescription>Signed-in beta user.</CardDescription>
              </CardHeader>
              <CardContent className="flex items-center gap-3">
                <Avatar className="size-12"><AvatarFallback>{session?.user?.username?.[0]?.toUpperCase() ?? 'U'}</AvatarFallback></Avatar>
                <div className="flex flex-col gap-1">
                  <p className="font-medium">{session?.user?.username}</p>
                  <p className="text-sm text-muted-foreground">{session?.user?.email || 'No email on profile'}</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle><span className="inline-flex items-center gap-2"><HugeiconsIcon icon={TimeQuarterPassIcon} size={18} /> Session</span></CardTitle>
                <CardDescription>Private beta access.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <p className="text-sm text-muted-foreground">Logout if this is a shared machine.</p>
                <Button variant="outline" onClick={submitLogout} disabled={busy}><HugeiconsIcon icon={Logout01Icon} size={16} /> Logout</Button>
              </CardContent>
            </Card>
          </section>
        </TabsContent>

        <TabsContent value="system">
          <Card>
            <CardHeader>
              <CardTitle>System health</CardTitle>
              <CardDescription>Technical status moved here so daily workflow stays clean.</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader><TableRow><TableHead>Signal</TableHead><TableHead>Status</TableHead><TableHead>What it means</TableHead></TableRow></TableHeader>
                <TableBody>
                  <TableRow><TableCell><HugeiconsIcon icon={ServerStack01Icon} size={16} /> API</TableCell><TableCell><Badge variant="outline">{health?.status ?? 'checking'}</Badge></TableCell><TableCell>Backend reachable.</TableCell></TableRow>
                  <TableRow><TableCell><HugeiconsIcon icon={Radio01Icon} size={16} /> Realtime</TableCell><TableCell><Badge variant="outline">Best effort</Badge></TableCell><TableCell>Meeting page resyncs from REST snapshot.</TableCell></TableRow>
                  <TableRow><TableCell><HugeiconsIcon icon={AiBrain03Icon} size={16} /> AI provider</TableCell><TableCell><Badge variant="outline">{providerLabel}</Badge></TableCell><TableCell>Workspace selected AI mode.</TableCell></TableRow>
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    );

    const commandActions = [
      { id: 'start' as AppTab, label: 'Go to Dashboard', description: 'Overview and recent meetings', shortcut: 'D', icon: Activity03Icon as HugeiconGlyph },
      { id: 'meetings' as AppTab, label: 'Go to Meetings', description: 'Create meetings and run workbench', shortcut: 'M', icon: File02Icon as HugeiconGlyph },
      { id: 'canvas' as AppTab, label: 'Go to Canvas', description: 'Open standalone canvas workspace', shortcut: 'C', icon: WorkflowSquare03Icon as HugeiconGlyph },
      { id: 'settings' as AppTab, label: 'Go to Settings', description: 'Team, AI, account, system', shortcut: 'S', icon: Settings01Icon as HugeiconGlyph },
      { id: 'help' as AppTab, label: 'Go to Help', description: 'Product map and terminology', shortcut: 'H', icon: InformationCircleIcon as HugeiconGlyph },
    ];
    const newUserSteps = [
      { title: 'Create team space', done: workspaceReady, action: 'Open Settings', tab: 'settings' as AppTab, detail: 'Team space keeps meetings, memory, and AI settings together.' },
      { title: 'Create meeting', done: meetingReady, action: 'Open Meetings', tab: 'meetings' as AppTab, detail: 'One meeting contains transcript, summary, actions, decisions, and outputs.' },
      { title: 'Add transcript', done: false, action: 'Use sample transcript', tab: 'meetings' as AppTab, detail: 'Paste notes or click sample transcript inside Capture.' },
      { title: 'Run summary', done: false, action: 'Use Commands', tab: 'meetings' as AppTab, detail: 'Run “summarize this meeting” after transcript exists.' },
    ];

    return (
      <SidebarProvider>
        <Sidebar variant="inset" collapsible="icon">
          <SidebarHeader>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton size="lg" isActive>
                  <span className="flex size-9 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground">KC</span>
                  <span className="flex flex-col gap-0.5">
                    <span className="font-heading text-sm font-medium">Khanect Command</span>
                    <span className="text-xs text-sidebar-foreground/70">Meeting AI</span>
                  </span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarHeader>
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel>App</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {navItems.map((item) => (
                    <SidebarMenuItem key={item.id}>
                      <SidebarMenuButton type="button" tooltip={item.description} isActive={activeTab === item.id} onClick={() => goTo(item.id)}>
                        <AppIcon icon={item.icon} data-icon="inline-start" />
                        <span>{item.label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
            <SidebarSeparator />
            <SidebarGroup>
              <SidebarGroupLabel>Current</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton tooltip="Active team space">
                      <AppIcon icon={Database02Icon} data-icon="inline-start" />
                      <span>{session?.active_workspace?.name ?? 'No team space'}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton tooltip="Selected meeting">
                      <AppIcon icon={WorkflowSquare03Icon} data-icon="inline-start" />
                      <span>{selectedMeeting?.title ?? 'No meeting selected'}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
          <SidebarFooter>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton>
                  <Avatar className="size-8">
                    <AvatarFallback className="text-xs font-semibold">{session?.user?.username?.[0]?.toUpperCase() ?? 'U'}</AvatarFallback>
                  </Avatar>
                  <span className="flex flex-col gap-0.5">
                    <span>{session?.user?.username}</span>
                    <span className="text-xs text-sidebar-foreground/70">Beta user</span>
                  </span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarFooter>
          <SidebarRail />
        </Sidebar>

        <SidebarInset>
          <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/80">
            <SidebarTrigger />
            <Separator orientation="vertical" className="min-h-6" />
            <Breadcrumb>
              <BreadcrumbList>
                <BreadcrumbItem><HugeiconsIcon icon={Home01Icon} size={16} /> Khanect Command</BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbPage>{pageTitle}</BreadcrumbPage></BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
            <div className="ml-auto flex items-center gap-2">
              <Badge variant="outline" className="font-mono"><HugeiconsIcon icon={ServerStack01Icon} size={14} /> API: {health?.status ?? (error ? 'check failed' : 'checking')}</Badge>
              <Button variant="outline" size="sm" onClick={() => setGuideOpen(true)}><HugeiconsIcon icon={InformationCircleIcon} size={16} /> Guide</Button>
              <Button variant="outline" size="sm" onClick={() => setGlobalSearchOpen(true)} disabled={!workspaceReady}><HugeiconsIcon icon={Search02Icon} size={16} /> Search</Button>
              <Button size="sm" onClick={() => goTo('meetings')} disabled={!workspaceReady}><HugeiconsIcon icon={Add02Icon} size={16} /> New meeting</Button>
              <Button variant="ghost" size="sm" onClick={submitLogout} disabled={busy}><HugeiconsIcon icon={Logout01Icon} size={16} /> Logout</Button>
            </div>
          </header>

          <main className="flex flex-1 flex-col gap-6 p-4 md:p-6">
            <section className="flex flex-col gap-2">
              <Badge variant="secondary" className="w-fit"><HugeiconsIcon icon={Task01Icon} size={14} /> {setupScore}/3 ready</Badge>
              <h1 className="font-heading text-3xl font-medium tracking-tight">{pageTitle}</h1>
              <p className="text-muted-foreground">
                {pageDescription}
              </p>
            </section>

            {activeTab === 'start' && (
              <>
                <Alert>
                  <AppIcon icon={InformationCircleIcon} data-icon="inline-start" />
                  <AlertTitle>Recommended path: create team space → create meeting → paste transcript → generate summary.</AlertTitle>
                  <AlertDescription className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <span>Technical health details moved out of your way. Main work now happens in Meetings.</span>
                    <Button variant="outline" size="sm" onClick={() => setGuideOpen(true)}><HugeiconsIcon icon={InformationCircleIcon} size={16} /> Open new-user guide</Button>
                  </AlertDescription>
                </Alert>
                <Card>
                  <CardHeader>
                    <CardTitle>Setup progress</CardTitle>
                    <CardDescription>Complete these before your first useful meeting run.</CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-5">
                    <Progress value={setupProgress} />
                    <div className="grid gap-3 md:grid-cols-4">
                      {newUserSteps.map((step, index) => (
                        <Card key={step.title}>
                          <CardContent className="flex flex-col gap-2">
                            <Badge variant={step.done ? 'default' : 'secondary'} className="w-fit">{index + 1}</Badge>
                            <CardTitle>{step.title}</CardTitle>
                            <CardDescription>{step.detail}</CardDescription>
                            <Button variant="ghost" size="sm" className="justify-start" onClick={() => goTo(step.tab)}><HugeiconsIcon icon={ArrowRight02Icon} size={16} /> {step.action}</Button>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                    <div className="grid gap-3 md:grid-cols-3">
                      {[
                        ['1', 'Team space', workspaceReady ? session?.active_workspace?.name ?? 'Selected' : 'Create or select team space', workspaceReady],
                        ['2', 'AI', providerReady ? providerLabel : 'Add OpenAI key or choose Local', providerReady],
                        ['3', 'Meeting', meetingReady ? selectedMeeting?.title ?? 'Selected' : 'Create meeting', meetingReady],
                      ].map(([step, title, text, ready]) => {
                        const stepIcons: Record<string, HugeiconGlyph> = { '1': UserGroupIcon, '2': AiBrain01Icon, '3': Calendar01Icon };
                        return (
                        <Card key={String(step)}>
                          <CardContent className="flex flex-col gap-2">
                            <HugeiconsIcon icon={stepIcons[String(step)]} size={24} />
                            <Badge variant={ready ? 'default' : 'secondary'} className="w-fit">Step {step}</Badge>
                            <CardTitle>{title}</CardTitle>
                            <CardDescription>{text}</CardDescription>
                          </CardContent>
                        </Card>
                      )})}
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>Recent meetings</CardTitle>
                    <CardDescription>Pick up where you left off.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {meetings.length ? (
                      <Table>
                        <TableHeader><TableRow><TableHead><span className="inline-flex items-center gap-1"><HugeiconsIcon icon={Calendar01Icon} size={14} /> Meeting</span></TableHead><TableHead><span className="inline-flex items-center gap-1"><HugeiconsIcon icon={CheckmarkCircle01Icon} size={14} /> Status</span></TableHead><TableHead className="text-right"><span className="inline-flex items-center gap-1 justify-end"><HugeiconsIcon icon={ArrowRight02Icon} size={14} /> Action</span></TableHead></TableRow></TableHeader>
                        <TableBody>
                          {meetings.slice(0, 5).map((meeting) => (
                            <TableRow key={meeting.id}>
                              <TableCell>{meeting.title}</TableCell>
                              <TableCell><Badge variant="outline">{meeting.status}</Badge></TableCell>
                              <TableCell className="text-right"><Button variant="ghost" size="sm" onClick={() => { setSelectedMeetingId(meeting.id); goTo('meetings'); }}><HugeiconsIcon icon={ArrowRight02Icon} size={16} /> Open</Button></TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    ) : (
                      <Empty>
                        <EmptyMedia variant="icon"><HugeiconsIcon icon={File02Icon} size={24} /></EmptyMedia>
                        <EmptyHeader><EmptyTitle>No meetings yet</EmptyTitle><EmptyDescription>Go to Meetings and create first meeting.</EmptyDescription></EmptyHeader>
                      </Empty>
                    )}
                  </CardContent>
                </Card>
              </>
            )}

            {activeTab === 'meetings' && (workspaceReady ? (
              <section className="grid gap-5 xl:grid-cols-[320px_minmax(0,1fr)]">
                <MeetingList meetings={meetings} selectedMeetingId={selectedMeetingId} busy={busy} onCreate={addMeeting} onSelect={setSelectedMeetingId} />
                {selectedMeetingId ? (
                  <MeetingDashboard key={meetingDashboardKey} meetingId={selectedMeetingId} onMeetingUpdated={updateMeeting} onOpenCanvas={openMeetingCanvas} onOpenCanvasScene={openCanvasScene} busy={busy} />
                ) : (
                  <Card><CardContent><Empty><EmptyHeader><EmptyTitle>Create or select meeting</EmptyTitle><EmptyDescription>After that, paste transcript text and generate outputs.</EmptyDescription></EmptyHeader></Empty></CardContent></Card>
                )}
              </section>
            ) : (
              <Card><CardContent><Empty><EmptyHeader><EmptyTitle>Create team space first</EmptyTitle><EmptyDescription>Open Settings to create/select team space.</EmptyDescription></EmptyHeader></Empty></CardContent></Card>
            ))}

            {activeTab === 'settings' && setupPanel}

            {activeTab === 'help' && (
              <Card>
                <CardHeader>
                  <CardTitle><span className="inline-flex items-center gap-2"><HugeiconsIcon icon={InformationCircleIcon} size={18} /> Product map</span></CardTitle>
                  <CardDescription>Simple names for each area.</CardDescription>
                </CardHeader>
                <CardContent>
                  <Accordion>
                    <AccordionItem value="team"><AccordionTrigger><HugeiconsIcon icon={Database02Icon} size={16} /> Team space</AccordionTrigger><AccordionContent>Container for team/client meeting memory and AI settings.</AccordionContent></AccordionItem>
                    <AccordionItem value="meeting"><AccordionTrigger><HugeiconsIcon icon={Calendar01Icon} size={16} /> Meeting</AccordionTrigger><AccordionContent>Place to paste transcript, view summary, commands, action items, decisions, and outputs.</AccordionContent></AccordionItem>
                    <AccordionItem value="memory"><AccordionTrigger><HugeiconsIcon icon={File02Icon} size={16} /> Memory search</AccordionTrigger><AccordionContent>Top-bar search scans active workspace memory. Meeting tab search stays limited to current meeting snapshot: transcript, summary, decisions, actions, commands, and artifacts.</AccordionContent></AccordionItem>
                    <AccordionItem value="outputs"><AccordionTrigger><HugeiconsIcon icon={Presentation01Icon} size={16} /> Outputs</AccordionTrigger><AccordionContent>Generated artifacts like diagrams, charts, briefs, and follow-up material.</AccordionContent></AccordionItem>
                  </Accordion>
                </CardContent>
              </Card>
            )}
          </main>

          <GlobalMemorySearch
            open={globalSearchOpen}
            onOpenChange={setGlobalSearchOpen}
            workspaceReady={workspaceReady}
            selectedMeetingId={selectedMeetingId}
            onOpenMeeting={openMeetingFromGlobalSearch}
            onCurrentMeetingActionItemCompleted={refreshCurrentMeetingFromGlobalSearch}
          />

          <CommandDialog open={commandOpen} onOpenChange={setCommandOpen} title="Khanect command menu" description="Jump to pages and common actions.">
            <Command>
              <CommandInput placeholder="Search pages or actions..." />
              <CommandList>
                <CommandEmpty>No action found.</CommandEmpty>
                <CommandGroup heading="Navigation">
                  {commandActions.map((action) => (
                    <CommandItem key={action.id} value={`${action.label} ${action.description}`} onSelect={() => goTo(action.id)}>
                      <HugeiconsIcon icon={action.icon} size={16} />
                      <span>{action.label}</span>
                      <span className="text-muted-foreground">{action.description}</span>
                      <CommandShortcut>{action.shortcut}</CommandShortcut>
                    </CommandItem>
                  ))}
                </CommandGroup>
                <CommandGroup heading="Meeting actions">
                  <CommandItem value="new user guide onboarding help" onSelect={() => { setGuideOpen(true); setCommandOpen(false); }}>
                    <HugeiconsIcon icon={InformationCircleIcon} size={16} />
                    <span>Open new-user guide</span>
                    <span className="text-muted-foreground">See first-run workflow.</span>
                    <CommandShortcut>G</CommandShortcut>
                  </CommandItem>
                  <CommandItem value="new meeting create" disabled={!workspaceReady} onSelect={() => goTo('meetings')}>
                    <HugeiconsIcon icon={Add02Icon} size={16} />
                    <span>New meeting</span>
                    <span className="text-muted-foreground">Open Meetings and create a call.</span>
                    <CommandShortcut>N</CommandShortcut>
                  </CommandItem>
                  <CommandItem value="ai settings openai local provider" onSelect={() => goTo('settings')}>
                    <HugeiconsIcon icon={AiBrain01Icon} size={16} />
                    <span>AI settings</span>
                    <span className="text-muted-foreground">Configure Local or OpenAI BYOK.</span>
                    <CommandShortcut>A</CommandShortcut>
                  </CommandItem>
                </CommandGroup>
              </CommandList>
            </Command>
          </CommandDialog>

          <Sheet open={guideOpen} onOpenChange={setGuideOpen}>
            <SheetContent className="sm:max-w-xl">
              <SheetHeader>
                <SheetTitle>New-user guide</SheetTitle>
                <SheetDescription>Follow this path to understand Khanect Command in under five minutes.</SheetDescription>
              </SheetHeader>
              <div className="flex flex-col gap-4 px-6">
                {newUserSteps.map((step, index) => (
                  <Card key={step.title}>
                    <CardContent className="flex gap-3">
                      <Badge variant={step.done ? 'default' : 'secondary'} className="mt-1 h-fit">{index + 1}</Badge>
                      <div className="flex flex-1 flex-col gap-2">
                        <CardTitle>{step.title}</CardTitle>
                        <CardDescription>{step.detail}</CardDescription>
                        <Button variant="outline" size="sm" className="w-fit" onClick={() => { goTo(step.tab); setGuideOpen(false); }}><HugeiconsIcon icon={ArrowRight02Icon} size={16} /> {step.action}</Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
                <Alert>
                  <AlertTitle>Fastest demo path</AlertTitle>
                  <AlertDescription>Create meeting → Use sample transcript → Add transcript → Run “summarize this meeting”.</AlertDescription>
                </Alert>
              </div>
              <SheetFooter>
                <Button onClick={() => { goTo('meetings'); setGuideOpen(false); }} disabled={!workspaceReady}><HugeiconsIcon icon={Calendar01Icon} size={16} /> Go to Meetings</Button>
                <Button variant="outline" onClick={() => setGuideOpen(false)}><HugeiconsIcon icon={Cancel01Icon} size={16} /> Close</Button>
              </SheetFooter>
            </SheetContent>
          </Sheet>
        </SidebarInset>
      </SidebarProvider>
    );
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
            <a href="#systems"><HugeiconsIcon icon={CommandIcon} size={14} /> SYSTEMS</a>
            <a href="#process"><HugeiconsIcon icon={WorkflowSquare03Icon} size={14} /> PROCESS</a>
            <a href="#access"><HugeiconsIcon icon={LockKeyIcon} size={14} /> ACCESS</a>
          </div>
          <button type="button" className="nav-cta" onClick={() => setShowLogin(true)}><HugeiconsIcon icon={LockKeyIcon} size={16} /> SIGN IN</button>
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
                <a className="secondary-cta" href="mailto:hello@khanect.com?subject=Khanect%20Command%20beta%20access"><HugeiconsIcon icon={Mail01Icon} size={16} /> REQUEST ACCESS</a>
              </div>
              <div className="hero-stats" aria-label="Beta system facts">
                <div><HugeiconsIcon icon={TimeQuarterPassIcon} size={14} /> <strong>5–10s</strong><span>CPU chunk cadence</span></div>
                <div><HugeiconsIcon icon={LockKeyIcon} size={14} /> <strong>0</strong><span>Public app ports</span></div>
                <div><HugeiconsIcon icon={Shield02Icon} size={14} /> <strong>403</strong><span>Status endpoint blocked</span></div>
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
          <Alert>
            <AppIcon icon={InformationCircleIcon} data-icon="inline-start" />
            <AlertTitle>Start here: Khanect Command turns meeting text into searchable memory, summaries, decisions, and artifacts.</AlertTitle>
            <AlertDescription>Follow 3 steps: choose workspace → create meeting → paste transcript and run AI commands.</AlertDescription>
          </Alert>

          <section className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)]">
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-col gap-1">
                    <CardTitle>Guided setup</CardTitle>
                    <CardDescription>{setupScore}/3 steps ready. Current provider: {providerLabel}.</CardDescription>
                  </div>
                  <Dialog>
                    <DialogTrigger render={<Button variant="outline" size="sm" />}>Product tour</DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle><HugeiconsIcon icon={InformationCircleIcon} size={18} /> How to use Khanect Command</DialogTitle>
                        <DialogDescription>Use one workspace per team or client. Use one meeting per call. Paste transcript text, then run summary, search, and artifact actions.</DialogDescription>
                      </DialogHeader>
                      <div className="flex flex-col gap-3 text-sm">
                        <p><strong>Workspace</strong> stores all meeting memory and provider settings.</p>
                        <p><strong>Meeting</strong> contains transcript, decisions, actions, commands, and artifacts.</p>
                        <p><strong>AI provider</strong> controls summary quality. Local works without keys. OpenAI BYOK uses your encrypted key.</p>
                      </div>
                    </DialogContent>
                  </Dialog>
                </div>
              </CardHeader>
              <CardContent className="flex flex-col gap-5">
                <Progress value={setupProgress} />
                <div className="grid gap-3 md:grid-cols-3">
                  {[
                    ['1', 'Workspace', workspaceReady ? session?.active_workspace?.name ?? 'Selected' : 'Create or select workspace', workspaceReady],
                    ['2', 'Provider', providerReady ? providerLabel : 'Add OpenAI key or choose local', providerReady],
                    ['3', 'Meeting', meetingReady ? selectedMeeting?.title ?? 'Selected' : 'Create meeting', meetingReady],
                  ].map(([step, title, text, ready]) => (
                    <Card key={String(step)}>
                      <CardContent className="flex flex-col gap-2">
                        <Badge variant={ready ? 'default' : 'secondary'} className="w-fit">Step {step}</Badge>
                        <CardTitle>{title}</CardTitle>
                        <CardDescription>{text}</CardDescription>
                      </CardContent>
                    </Card>
                  ))}
                </div>
                <Accordion>
                  <AccordionItem value="help">
                    <AccordionTrigger><HugeiconsIcon icon={HelpCircleIcon} size={16} /> What should I do after setup?</AccordionTrigger>
                    <AccordionContent>
                      Create a meeting, paste transcript text in Transcript, then use Commands for summary/action extraction and Artifacts for diagrams or docs. Memory search finds anything from meeting snapshot.
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center gap-3">
                  <Avatar className="size-10">
                    <AvatarFallback className="text-xs font-semibold">{session?.user?.username?.[0]?.toUpperCase() ?? 'U'}</AvatarFallback>
                  </Avatar>
                  <div className="flex flex-col gap-1">
                    <CardTitle>{session?.user?.username}</CardTitle>
                    <CardDescription>{session?.user?.email || 'Signed in beta user'}</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <Badge variant="outline" className="w-fit font-mono" data-state={apiState}>
                  <AppIcon icon={ServerStack01Icon} data-icon="inline-start" />
                  API: {health?.status ?? (error ? 'check failed' : 'checking')}
                </Badge>
                <Button variant="ghost" size="sm" onClick={submitLogout} disabled={busy}>
                  <AppIcon icon={Logout01Icon} data-icon="inline-start" /> Logout
                </Button>
              </CardContent>
            </Card>
          </section>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="gap-4">
            <TabsList>
              <TabsTrigger value="start"><HugeiconsIcon icon={Settings01Icon} size={16} /> 1. Setup</TabsTrigger>
              <TabsTrigger value="meetings" disabled={!workspaceReady}><HugeiconsIcon icon={Calendar01Icon} size={16} /> 2. Meetings</TabsTrigger>
              <TabsTrigger value="help"><HugeiconsIcon icon={InformationCircleIcon} size={16} /> Help</TabsTrigger>
            </TabsList>

            <TabsContent value="start">
              <section className="grid gap-4 lg:grid-cols-3">
                <Card>
                  <CardHeader>
                    <CardTitle><span className="inline-flex items-center gap-2"><HugeiconsIcon icon={Database02Icon} size={18} /> Workspace</span></CardTitle>
                    <CardDescription>Pick where meeting data writes.</CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-4">
                    <FieldGroup>
                      <Field>
                        <FieldLabel>Active workspace</FieldLabel>
                        <Select value={activeWorkspaceId || undefined} onValueChange={(value) => value && changeWorkspace(value)} disabled={busy || !session?.workspaces.length}>
                          <SelectTrigger className="w-full" aria-label="Active workspace">
                            <SelectValue placeholder="No workspace selected" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectGroup>
                              {session?.workspaces.map((workspace) => (
                                <SelectItem value={workspace.id} key={workspace.id}><HugeiconsIcon icon={Database02Icon} size={16} /> {workspace.name}</SelectItem>
                              ))}
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                      </Field>
                    </FieldGroup>
                    <Separator />
                    <form onSubmit={submitWorkspace}>
                      <FieldGroup>
                        <Field>
                          <FieldLabel htmlFor="workspace-name"><span className="inline-flex items-center gap-1.5"><HugeiconsIcon icon={Database02Icon} size={14} /> New workspace name</span></FieldLabel>
                          <Input id="workspace-name" value={workspaceName} onChange={(event) => setWorkspaceName(event.target.value)} required />
                        </Field>
                        <Field>
                          <FieldLabel htmlFor="workspace-slug"><span className="inline-flex items-center gap-1.5"><HugeiconsIcon icon={TextIcon} size={14} /> Slug</span></FieldLabel>
                          <Input id="workspace-slug" value={workspaceSlug} placeholder={generatedSlug || 'my-workspace'} onChange={(event) => setWorkspaceSlug(slugify(event.target.value))} />
                          <FieldDescription>Leave blank to auto-generate.</FieldDescription>
                        </Field>
                        <Button type="submit" disabled={busy || !workspaceName.trim()}><HugeiconsIcon icon={Add02Icon} size={16} /> Create workspace</Button>
                      </FieldGroup>
                    </form>
                  </CardContent>
                </Card>

                <Card className="lg:col-span-2">
                  <CardHeader>
                    <CardTitle><span className="inline-flex items-center gap-2"><HugeiconsIcon icon={AiBrain01Icon} size={18} /> AI provider</span></CardTitle>
                    <CardDescription>Local works immediately. OpenAI BYOK improves summaries with encrypted workspace key.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={submitAiProvider}>
                      <FieldGroup>
                        <Field>
                          <FieldLabel>Provider mode</FieldLabel>
                          <ToggleGroup value={[aiProvider]} onValueChange={(value) => value[0] && setAiProvider(value[0] as AiProviderSettings['provider'])} variant="outline" className="flex-wrap" disabled={busy || !session?.active_workspace}>
                            <ToggleGroupItem value="local_extractive">Local</ToggleGroupItem>
                            <ToggleGroupItem value="ollama">Ollama</ToggleGroupItem>
                            <ToggleGroupItem value="openai">OpenAI BYOK</ToggleGroupItem>
                          </ToggleGroup>
                          <FieldDescription>Choose Local if you want no external API key.</FieldDescription>
                        </Field>
                        <Field>
                          <FieldLabel htmlFor="ai-model"><span className="inline-flex items-center gap-1.5"><HugeiconsIcon icon={AiBrain01Icon} size={14} /> OpenAI model</span></FieldLabel>
                          <Input id="ai-model" value={aiModel} placeholder={aiSettings?.model_choices?.[0] ?? 'gpt-4o-mini'} onChange={(event) => setAiModel(event.target.value)} disabled={busy || aiProvider !== 'openai'} />
                          <FieldDescription>{aiSettings?.model_choices?.length ? `Suggested: ${aiSettings.model_choices.join(', ')}` : 'Custom model ID allowed.'}</FieldDescription>
                        </Field>
                        {aiProvider === 'openai' && (
                          <Field>
                            <FieldLabel htmlFor="openai-key"><span className="inline-flex items-center gap-1.5"><HugeiconsIcon icon={LockKeyIcon} size={14} /> OpenAI API key</span></FieldLabel>
                            <Input id="openai-key" type="password" autoComplete="off" value={openAiKey} placeholder={aiSettings?.credential?.configured ? `Stored key ending ${aiSettings.credential.secret_last4}` : 'sk-...'} onChange={(event) => setOpenAiKey(event.target.value)} disabled={busy} />
                            <FieldDescription>Write-only. Stored encrypted. Requests use store=false.</FieldDescription>
                          </Field>
                        )}
                        <div className="flex flex-wrap gap-2">
                          <Button type="submit" disabled={busy || !session?.active_workspace}><HugeiconsIcon icon={CheckmarkCircle01Icon} size={16} /> Save provider</Button>
                          <Button type="button" variant="outline" onClick={testOpenAiProvider} disabled={busy || aiProvider !== 'openai' || !aiSettings?.credential?.configured}><HugeiconsIcon icon={AiSettingIcon} size={16} /> Test key</Button>
                          <Button type="button" variant="ghost" onClick={removeOpenAiProvider} disabled={busy || !aiSettings?.credential?.configured}><HugeiconsIcon icon={Delete02Icon} size={16} /> Remove key</Button>
                        </div>
                        <p className="text-sm text-muted-foreground" role="status">
                          {providerStatus || (aiSettings?.credential?.configured ? `OpenAI configured · ${aiSettings.credential.last_validation_status || 'untested'}` : 'No OpenAI key configured.')}
                        </p>
                      </FieldGroup>
                    </form>
                  </CardContent>
                </Card>
              </section>
            </TabsContent>

            <TabsContent value="meetings">
              {session?.active_workspace ? (
                <section className="grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
                  <MeetingList meetings={meetings} selectedMeetingId={selectedMeetingId} busy={busy} onCreate={addMeeting} onSelect={setSelectedMeetingId} />
                  {selectedMeetingId ? (
                    <MeetingDashboard key={meetingDashboardKey} meetingId={selectedMeetingId} onMeetingUpdated={updateMeeting} onOpenCanvas={openMeetingCanvas} onOpenCanvasScene={openCanvasScene} busy={busy} />
                  ) : (
                    <Card>
                      <CardContent>
                        <Empty>
                          <EmptyHeader>
                            <EmptyTitle>Create your first meeting</EmptyTitle>
                            <EmptyDescription>Use left panel. Then paste transcript text and run AI commands.</EmptyDescription>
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
                        <EmptyDescription>Open Setup tab and create or select workspace first.</EmptyDescription>
                      </EmptyHeader>
                    </Empty>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="help">
              <Card>
                <CardHeader>
                  <CardTitle><span className="inline-flex items-center gap-2"><HugeiconsIcon icon={InformationCircleIcon} size={18} /> Product map</span></CardTitle>
                  <CardDescription>Where things are and what each area does.</CardDescription>
                </CardHeader>
                <CardContent>
                  <Accordion>
                    <AccordionItem value="workspace">
                      <AccordionTrigger><HugeiconsIcon icon={Database02Icon} size={16} /> Workspace</AccordionTrigger>
                      <AccordionContent>Team/client container. AI provider key and all meeting memory belong here.</AccordionContent>
                    </AccordionItem>
                    <AccordionItem value="meeting">
                      <AccordionTrigger><HugeiconsIcon icon={Calendar01Icon} size={16} /> Meeting</AccordionTrigger>
                      <AccordionContent>Call container. Paste transcript, review summary, decisions, actions, commands, jobs, and artifacts.</AccordionContent>
                    </AccordionItem>
                    <AccordionItem value="commands">
                      <AccordionTrigger><HugeiconsIcon icon={CommandIcon} size={16} /> Commands</AccordionTrigger>
                      <AccordionContent>Ask meeting questions, update summary, extract actions, or generate follow-up work from transcript context.</AccordionContent>
                    </AccordionItem>
                    <AccordionItem value="artifacts">
                      <AccordionTrigger><HugeiconsIcon icon={Presentation01Icon} size={16} /> Artifacts</AccordionTrigger>
                      <AccordionContent>Create diagrams, charts, notes, or presentation-ready outputs from meeting memory.</AccordionContent>
                    </AccordionItem>
                  </Accordion>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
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
              <AppIcon icon={Database02Icon} size={32} />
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
                <HugeiconsIcon icon={UserIcon} size={16} /> Username
                <input value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" required />
              </label>
              <label>
                <HugeiconsIcon icon={LockKeyIcon} size={16} /> Password
                <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required />
              </label>
              <button type="submit" disabled={busy}><HugeiconsIcon icon={ArrowRight02Icon} size={16} /> Sign in</button>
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
                {error && <p className="text-destructive"><HugeiconsIcon icon={AlertDiamondIcon} size={14} className="inline shrink-0 mr-1" />{error}</p>}
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </main>
  );
}

const rootElement = document.getElementById('root');

if (rootElement) {
  createRoot(rootElement).render(
    <TooltipProvider>
      <App />
      <Toaster />
    </TooltipProvider>
  );
}
