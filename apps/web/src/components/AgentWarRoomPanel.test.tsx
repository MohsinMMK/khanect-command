import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { AgentActivity, ApprovalRequest, MemoryProposal, SimulationOutput, ToolCall, WorkflowRun } from '../api';
import { AgentWarRoomPanel } from './AgentWarRoomPanel';

const now = '2026-05-17T00:00:00.000Z';

function workflow(overrides: Partial<WorkflowRun> = {}): WorkflowRun {
  return {
    id: 'workflow-1',
    workspace: 'workspace-1',
    meeting: 'meeting-1',
    job: 'job-1',
    workflow_type: 'war_room',
    status: 'paused_for_approval',
    metadata: {},
    created_at: now,
    updated_at: now,
    ...overrides,
  };
}

const agentActivity: AgentActivity[] = [
  {
    workflow: 'workflow-1',
    workflow_type: 'war_room',
    agent: 'Skeptic',
    tool_call_id: 'tool-1',
    tool_name: 'skeptic.contradiction_radar',
    status: 'succeeded',
    current_task: 'Challenge claims against prior decisions.',
    confidence: 0.81,
    output: { objections: ['Public-facing changes need approval evidence.'] },
    requires_approval: false,
    updated_at: now,
  },
];

const toolCalls: ToolCall[] = [
  {
    id: 'tool-1',
    workspace: 'workspace-1',
    meeting: 'meeting-1',
    workflow: 'workflow-1',
    job: 'job-1',
    tool_name: 'skeptic.contradiction_radar',
    status: 'succeeded',
    input: {},
    output: { agent: 'Skeptic' },
    error_message: '',
    created_at: now,
    updated_at: now,
  },
];

const approvals: ApprovalRequest[] = [
  {
    id: 'approval-1',
    workspace: 'workspace-1',
    meeting: 'meeting-1',
    workflow: 'workflow-1',
    job: 'job-1',
    action_type: 'save_memory',
    title: 'Approve durable memory write',
    status: 'pending',
    payload: { fact: 'Remember approval gate.' },
    decision_reason: '',
    resolved_by: null,
    resolved_at: null,
    created_at: now,
    updated_at: now,
  },
];

const memoryProposals: MemoryProposal[] = [
  {
    id: 'memory-1',
    workspace: 'workspace-1',
    meeting: 'meeting-1',
    workflow: 'workflow-1',
    approval: 'approval-1',
    fact: 'Meeting reviewed launch risk with approve-to-act controls.',
    source: 'agentic_workflow',
    scope: 'meeting',
    sensitivity: 'normal',
    confidence: 0.84,
    status: 'pending',
    expires_at: null,
    approved_at: null,
    metadata: {},
    created_at: now,
    updated_at: now,
  },
];

const simulationOutputs: SimulationOutput[] = [
  {
    workflow: 'workflow-1',
    workflow_type: 'war_room',
    prompt: 'Should we launch?',
    scenarios: [{ name: 'Failure case', outcome: 'Acting without approval creates risk.', risk: 'High' }],
  },
];

describe('AgentWarRoomPanel', () => {
  it('renders agent activity, simulations, approvals, and memory proposals', () => {
    render(
      <AgentWarRoomPanel
        workflows={[workflow()]}
        toolCalls={toolCalls}
        agentActivity={agentActivity}
        approvalRequests={approvals}
        memoryProposals={memoryProposals}
        simulationOutputs={simulationOutputs}
        onStartWorkflow={vi.fn()}
        onResolveApproval={vi.fn()}
        busy={false}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Agent War Room' })).toBeInTheDocument();
    expect(screen.getByText('Skeptic')).toBeInTheDocument();
    expect(screen.getByText('Public-facing changes need approval evidence.')).toBeInTheDocument();
    expect(screen.getByText('Failure case')).toBeInTheDocument();
    expect(screen.getByText('Meeting reviewed launch risk with approve-to-act controls.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Approve' })).toBeInTheDocument();
  });

  it('starts war room workflows and resolves approvals with reasons', async () => {
    const user = userEvent.setup();
    const onStartWorkflow = vi.fn().mockResolvedValue(undefined);
    const onResolveApproval = vi.fn().mockResolvedValue(undefined);
    render(
      <AgentWarRoomPanel
        workflows={[workflow()]}
        toolCalls={toolCalls}
        agentActivity={agentActivity}
        approvalRequests={approvals}
        memoryProposals={memoryProposals}
        simulationOutputs={simulationOutputs}
        onStartWorkflow={onStartWorkflow}
        onResolveApproval={onResolveApproval}
        busy={false}
      />,
    );

    await user.type(screen.getByPlaceholderText('Ask agent team what to evaluate'), 'Should we launch public beta?');
    await user.click(screen.getByRole('button', { name: 'Run workflow' }));
    await user.type(screen.getByPlaceholderText('Approval reason'), 'Evidence looks sufficient.');
    await user.click(screen.getByRole('button', { name: 'Approve' }));

    await waitFor(() => expect(onStartWorkflow).toHaveBeenCalledWith('war_room', 'Should we launch public beta?'));
    expect(onResolveApproval).toHaveBeenCalledWith('approval-1', 'approved', 'Evidence looks sufficient.');
  });

  it('starts selected workflow types from the command console', async () => {
    const user = userEvent.setup();
    const onStartWorkflow = vi.fn().mockResolvedValue(undefined);
    render(
      <AgentWarRoomPanel
        workflows={[workflow({ workflow_type: 'future_simulation' })]}
        toolCalls={toolCalls}
        agentActivity={agentActivity}
        approvalRequests={[]}
        memoryProposals={memoryProposals}
        simulationOutputs={simulationOutputs}
        onStartWorkflow={onStartWorkflow}
        onResolveApproval={vi.fn()}
        busy={false}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Future Simulator' }));
    await user.type(screen.getByPlaceholderText('Ask agent team what to evaluate'), 'Model launch risk');
    await user.click(screen.getByRole('button', { name: 'Run workflow' }));

    await waitFor(() => expect(onStartWorkflow).toHaveBeenCalledWith('future_simulation', 'Model launch risk'));
    expect(screen.getByText('Approve-to-act queue clear')).toBeInTheDocument();
  });
});
