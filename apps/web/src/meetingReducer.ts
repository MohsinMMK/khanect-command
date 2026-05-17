import type { ActionItem, AgentActivity, ApprovalRequest, GeneratedArtifact, JobRun, Meeting, MeetingCommand, MeetingDecision, MeetingSnapshot, MeetingSummary, MemoryProposal, OutboxEvent, ResearchResult, ResearchTask, SimulationOutput, ToolCall, TranscriptSegment, UploadedContext, WorkflowRun } from './api';

export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'offline';

export type MeetingState = {
  meeting: Meeting | null;
  segments: TranscriptSegment[];
  artifacts: GeneratedArtifact[];
  jobs: JobRun[];
  decisions: MeetingDecision[];
  actionItems: ActionItem[];
  summary: MeetingSummary | null;
  commands: MeetingCommand[];
  contextUploads: UploadedContext[];
  researchTasks: ResearchTask[];
  researchResults: ResearchResult[];
  workflowRuns: WorkflowRun[];
  toolCalls: ToolCall[];
  approvalRequests: ApprovalRequest[];
  memoryProposals: MemoryProposal[];
  agentActivity: AgentActivity[];
  simulationOutputs: SimulationOutput[];
  events: OutboxEvent[];
  connectionStatus: ConnectionStatus;
  lastSnapshotAt: string | null;
};

export type MeetingAction =
  | { type: 'snapshotLoaded'; snapshot: MeetingSnapshot }
  | { type: 'eventReceived'; event: OutboxEvent }
  | { type: 'segmentCreated'; segment: TranscriptSegment }
  | { type: 'artifactRequested'; artifact: GeneratedArtifact }
  | { type: 'commandRequested'; command: MeetingCommand }
  | { type: 'agenticWorkflowRequested'; workflow: WorkflowRun }
  | { type: 'approvalResolved'; approval: ApprovalRequest }
  | { type: 'commandsLoaded'; commands: MeetingCommand[] }
  | { type: 'jobsLoaded'; jobs: JobRun[] }
  | { type: 'meetingEnded'; meeting: Meeting }
  | { type: 'connectionChanged'; status: ConnectionStatus };

export const initialMeetingState: MeetingState = {
  meeting: null,
  segments: [],
  artifacts: [],
  jobs: [],
  decisions: [],
  actionItems: [],
  summary: null,
  commands: [],
  contextUploads: [],
  researchTasks: [],
  researchResults: [],
  workflowRuns: [],
  toolCalls: [],
  approvalRequests: [],
  memoryProposals: [],
  agentActivity: [],
  simulationOutputs: [],
  events: [],
  connectionStatus: 'idle',
  lastSnapshotAt: null,
};

function byId<T extends { id: string }>(items: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of items) map.set(item.id, { ...map.get(item.id), ...item });
  return [...map.values()];
}

function sortSegments(items: TranscriptSegment[]): TranscriptSegment[] {
  return byId(items).sort((a, b) => a.start_ms - b.start_ms || a.created_at.localeCompare(b.created_at));
}

function sortEvents(items: OutboxEvent[]): OutboxEvent[] {
  return byId(items).sort((a, b) => a.created_at.localeCompare(b.created_at));
}

function sortArtifacts(items: GeneratedArtifact[]): GeneratedArtifact[] {
  return byId(items).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

function sortJobs(items: JobRun[]): JobRun[] {
  return byId(items).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

function sortDecisions(items: MeetingDecision[]): MeetingDecision[] {
  return byId(items).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

function sortActionItems(items: ActionItem[]): ActionItem[] {
  return byId(items).sort((a, b) => a.status.localeCompare(b.status) || (a.due_at ?? '').localeCompare(b.due_at ?? '') || b.created_at.localeCompare(a.created_at));
}

function sortCommands(items: MeetingCommand[]): MeetingCommand[] {
  return byId(items).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

function sortContextUploads(items: UploadedContext[]): UploadedContext[] {
  return byId(items).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

function sortResearchTasks(items: ResearchTask[]): ResearchTask[] {
  return byId(items).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

function sortResearchResults(items: ResearchResult[]): ResearchResult[] {
  return byId(items).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

function sortWorkflowRuns(items: WorkflowRun[]): WorkflowRun[] {
  return byId(items).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

function sortToolCalls(items: ToolCall[]): ToolCall[] {
  return byId(items).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

function sortApprovalRequests(items: ApprovalRequest[]): ApprovalRequest[] {
  return byId(items).sort((a, b) => a.status.localeCompare(b.status) || b.created_at.localeCompare(a.created_at));
}

function sortMemoryProposals(items: MemoryProposal[]): MemoryProposal[] {
  return byId(items).sort((a, b) => a.status.localeCompare(b.status) || b.created_at.localeCompare(a.created_at));
}

function segmentFromEvent(event: OutboxEvent): TranscriptSegment | null {
  if (event.event_type !== 'transcript.segment.created') return null;
  return event.payload.segment ?? null;
}

function decisionFromEvent(event: OutboxEvent): MeetingDecision | null {
  if (event.event_type !== 'decision.created') return null;
  return event.payload.decision ?? null;
}

function actionItemFromEvent(event: OutboxEvent): ActionItem | null {
  if (event.event_type !== 'action_item.created') return null;
  return event.payload.action_item ?? null;
}

function commandFromEvent(event: OutboxEvent): MeetingCommand | null {
  if (!['meeting.command.queued', 'meeting.command.running', 'meeting.command.completed', 'meeting.command.failed', 'meeting.command.unsupported'].includes(event.event_type)) return null;
  return event.payload.command ?? null;
}

function summaryFromEvent(event: OutboxEvent): MeetingSummary | null {
  if (!['meeting.summary.queued', 'meeting.summary.updated', 'meeting.summary.failed'].includes(event.event_type)) return null;
  return event.payload.summary ?? null;
}

function workflowFromEvent(event: OutboxEvent): WorkflowRun | null {
  if (!['workflow.run.queued', 'workflow.run.started', 'workflow.run.paused_for_approval', 'workflow.run.failed'].includes(event.event_type)) return null;
  return event.payload.workflow ?? null;
}

function toolCallFromEvent(event: OutboxEvent): ToolCall | null {
  if (event.event_type !== 'agent.tool.succeeded') return null;
  return event.payload.tool_call ?? null;
}

function approvalFromEvent(event: OutboxEvent): ApprovalRequest | null {
  if (!['workflow.run.paused_for_approval', 'approval.approved', 'approval.rejected'].includes(event.event_type)) return null;
  return event.payload.approval_request ?? null;
}

function memoryProposalsFromEvent(event: OutboxEvent): MemoryProposal[] {
  if (event.event_type === 'workflow.run.paused_for_approval' && event.payload.memory_proposal) return [event.payload.memory_proposal];
  if (['approval.approved', 'approval.rejected'].includes(event.event_type) && Array.isArray(event.payload.memory_proposals)) return event.payload.memory_proposals;
  return [];
}

function newerSummary(current: MeetingSummary | null, incoming: MeetingSummary | null): MeetingSummary | null {
  if (!incoming) return current;
  if (!current) return incoming;
  if (incoming.revision > current.revision) return incoming;
  if (incoming.revision === current.revision && incoming.updated_at >= current.updated_at) return incoming;
  return current;
}

export function meetingReducer(state: MeetingState, action: MeetingAction): MeetingState {
  switch (action.type) {
    case 'snapshotLoaded':
      return {
        ...state,
        meeting: action.snapshot.meeting,
        segments: sortSegments(action.snapshot.segments),
        artifacts: sortArtifacts(action.snapshot.artifacts),
        jobs: sortJobs(action.snapshot.jobs ?? []),
        decisions: sortDecisions(action.snapshot.decisions ?? []),
        actionItems: sortActionItems(action.snapshot.action_items ?? []),
        summary: action.snapshot.summary ?? null,
        commands: sortCommands(action.snapshot.commands ?? []),
        contextUploads: sortContextUploads(action.snapshot.context_uploads ?? []),
        researchTasks: sortResearchTasks(action.snapshot.research_tasks ?? []),
        researchResults: sortResearchResults(action.snapshot.research_results ?? []),
        workflowRuns: sortWorkflowRuns(action.snapshot.workflow_runs ?? []),
        toolCalls: sortToolCalls(action.snapshot.tool_calls ?? []),
        approvalRequests: sortApprovalRequests(action.snapshot.approval_requests ?? []),
        memoryProposals: sortMemoryProposals(action.snapshot.memory_proposals ?? []),
        agentActivity: action.snapshot.agent_activity ?? [],
        simulationOutputs: action.snapshot.simulation_outputs ?? [],
        events: sortEvents(action.snapshot.events),
        lastSnapshotAt: new Date().toISOString(),
      };
    case 'eventReceived': {
      const segment = segmentFromEvent(action.event);
      const decision = decisionFromEvent(action.event);
      const actionItem = actionItemFromEvent(action.event);
      const command = commandFromEvent(action.event);
      const summary = summaryFromEvent(action.event);
      const workflow = workflowFromEvent(action.event);
      const toolCall = toolCallFromEvent(action.event);
      const approval = approvalFromEvent(action.event);
      const memoryProposals = memoryProposalsFromEvent(action.event);
      return {
        ...state,
        segments: segment ? sortSegments([...state.segments, segment]) : state.segments,
        decisions: decision ? sortDecisions([...state.decisions, decision]) : state.decisions,
        actionItems: actionItem ? sortActionItems([...state.actionItems, actionItem]) : state.actionItems,
        summary: newerSummary(state.summary, summary),
        commands: command ? sortCommands([...state.commands, command]) : state.commands,
        workflowRuns: workflow ? sortWorkflowRuns([...state.workflowRuns, workflow]) : state.workflowRuns,
        toolCalls: toolCall ? sortToolCalls([...state.toolCalls, toolCall]) : state.toolCalls,
        approvalRequests: approval ? sortApprovalRequests([...state.approvalRequests, approval]) : state.approvalRequests,
        memoryProposals: memoryProposals.length ? sortMemoryProposals([...state.memoryProposals, ...memoryProposals]) : state.memoryProposals,
        events: sortEvents([...state.events, action.event]),
      };
    }
    case 'segmentCreated':
      return { ...state, segments: sortSegments([...state.segments, action.segment]) };
    case 'artifactRequested':
      return { ...state, artifacts: sortArtifacts([...state.artifacts, action.artifact]) };
    case 'commandRequested':
      return { ...state, commands: sortCommands([...state.commands, action.command]) };
    case 'agenticWorkflowRequested':
      return { ...state, workflowRuns: sortWorkflowRuns([...state.workflowRuns, action.workflow]) };
    case 'approvalResolved':
      return { ...state, approvalRequests: sortApprovalRequests([...state.approvalRequests, action.approval]) };
    case 'commandsLoaded':
      return { ...state, commands: sortCommands([...state.commands, ...action.commands]) };
    case 'jobsLoaded':
      return { ...state, jobs: sortJobs([...state.jobs, ...action.jobs]) };
    case 'meetingEnded':
      return { ...state, meeting: action.meeting };
    case 'connectionChanged':
      return { ...state, connectionStatus: action.status };
    default:
      return state;
  }
}
