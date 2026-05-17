import { FormEvent, useState } from 'react';
import { AiBrain01Icon, CheckmarkCircle01Icon, SentIcon, ShieldUserIcon, TimeQuarterPassIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import type { AgentActivity, ApprovalRequest, MemoryProposal, SimulationOutput, ToolCall, WorkflowRun } from '../api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Textarea } from '@/components/ui/textarea';

type Props = {
  workflows: WorkflowRun[];
  toolCalls: ToolCall[];
  agentActivity: AgentActivity[];
  approvalRequests: ApprovalRequest[];
  memoryProposals: MemoryProposal[];
  simulationOutputs: SimulationOutput[];
  onStartWorkflow: (workflowType: WorkflowRun['workflow_type'], prompt: string) => Promise<void>;
  onResolveApproval: (approvalId: string, decision: 'approved' | 'rejected', reason: string) => Promise<void>;
  busy?: boolean;
};

function renderOutputValue(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map(renderOutputValue).filter(Boolean).join(' ');
  if (typeof value === 'object') return Object.values(value as Record<string, unknown>).map(renderOutputValue).filter(Boolean).join(' ');
  return String(value);
}

export function AgentWarRoomPanel({ workflows, toolCalls, agentActivity, approvalRequests, memoryProposals, simulationOutputs, onStartWorkflow, onResolveApproval, busy = false }: Props) {
  const [prompt, setPrompt] = useState('');
  const [approvalReasons, setApprovalReasons] = useState<Record<string, string>>({});
  const pendingApprovals = approvalRequests.filter((approval) => approval.status === 'pending');
  const latestWorkflow = workflows[0];

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!prompt.trim() || busy) return;
    await onStartWorkflow('war_room', prompt.trim());
    setPrompt('');
  }

  async function resolve(approval: ApprovalRequest, decision: 'approved' | 'rejected') {
    await onResolveApproval(approval.id, decision, approvalReasons[approval.id] ?? '');
  }

  return (
    <Card>
      <CardHeader>
        <CardDescription>Agno agentic workflows</CardDescription>
        <CardTitle className="flex items-center gap-2">
          <HugeiconsIcon icon={AiBrain01Icon} data-icon="inline-start" />
          <h2>Agent War Room</h2>
        </CardTitle>
        <CardDescription>Parallel agent teams critique, simulate, draft, and prepare actions. External changes stay approval-gated.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <form onSubmit={submit}>
          <FieldGroup>
            <Field>
              <FieldLabel>Team prompt</FieldLabel>
              <Input value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder="Ask agent team what to evaluate" disabled={busy} />
            </Field>
            <Button type="submit" disabled={busy || !prompt.trim()}>
              <HugeiconsIcon icon={SentIcon} data-icon="inline-start" />
              Start War Room
            </Button>
          </FieldGroup>
        </form>

        <div className="grid gap-2 sm:grid-cols-3">
          <div className="rounded-lg border p-3">
            <p className="text-muted-foreground text-sm">Latest workflow</p>
            <p className="font-medium">{latestWorkflow ? latestWorkflow.workflow_type.replace(/_/g, ' ') : 'none'}</p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-muted-foreground text-sm">Team steps</p>
            <p className="font-medium">{toolCalls.length}</p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-muted-foreground text-sm">Approvals</p>
            <p className="font-medium">{pendingApprovals.length} pending</p>
          </div>
        </div>

        <ScrollArea className="h-[34rem] pr-3">
          <div className="flex flex-col gap-3">
            {agentActivity.length === 0 && (
              <Empty>
                <EmptyHeader>
                  <EmptyTitle>No agent team run yet</EmptyTitle>
                  <EmptyDescription>Start War Room to create auditable parallel agent activity.</EmptyDescription>
                </EmptyHeader>
              </Empty>
            )}
            {agentActivity.map((item) => (
              <article className="grid gap-2 rounded-lg border p-3" key={`${item.workflow}-${item.tool_call_id}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge>{item.agent}</Badge>
                  <Badge variant="outline">{item.status}</Badge>
                  {item.requires_approval && <Badge variant="secondary">approval gated</Badge>}
                </div>
                <strong>{item.current_task}</strong>
                <p className="text-muted-foreground">{renderOutputValue(item.output)}</p>
                <small className="text-muted-foreground">Confidence {Math.round(item.confidence * 100)}%</small>
              </article>
            ))}

            {simulationOutputs.flatMap((output) => output.scenarios.map((scenario) => (
              <article className="grid gap-1 rounded-lg border p-3" key={`${output.workflow}-${scenario.name}`}>
                <div className="flex items-center gap-2">
                  <HugeiconsIcon icon={TimeQuarterPassIcon} data-icon="inline-start" />
                  <Badge variant="outline">{output.workflow_type}</Badge>
                </div>
                <strong>{scenario.name}</strong>
                <p>{scenario.outcome}</p>
                <p className="text-muted-foreground">{scenario.risk}</p>
              </article>
            )))}

            {memoryProposals.map((proposal) => (
              <article className="grid gap-2 rounded-lg border p-3" key={proposal.id}>
                <div className="flex flex-wrap items-center gap-2">
                  <HugeiconsIcon icon={ShieldUserIcon} data-icon="inline-start" />
                  <Badge variant="outline">{proposal.status}</Badge>
                  <Badge variant="secondary">{proposal.sensitivity}</Badge>
                </div>
                <strong>Memory proposal</strong>
                <p>{proposal.fact}</p>
                <small className="text-muted-foreground">{proposal.source} · {proposal.scope} · confidence {Math.round(proposal.confidence * 100)}%</small>
              </article>
            ))}

            {pendingApprovals.map((approval) => (
              <article className="grid gap-3 rounded-lg border p-3" key={approval.id}>
                <div className="flex flex-wrap items-center gap-2">
                  <HugeiconsIcon icon={CheckmarkCircle01Icon} data-icon="inline-start" />
                  <Badge>{approval.action_type}</Badge>
                  <Badge variant="outline">{approval.status}</Badge>
                </div>
                <strong>{approval.title}</strong>
                <p className="text-muted-foreground">{renderOutputValue(approval.payload)}</p>
                <Textarea
                  value={approvalReasons[approval.id] ?? ''}
                  onChange={(event) => setApprovalReasons((current) => ({ ...current, [approval.id]: event.target.value }))}
                  placeholder="Approval reason"
                  disabled={busy}
                />
                <div className="flex flex-wrap gap-2">
                  <Button type="button" onClick={() => resolve(approval, 'approved')} disabled={busy}>Approve</Button>
                  <Button type="button" variant="outline" onClick={() => resolve(approval, 'rejected')} disabled={busy}>Reject</Button>
                </div>
              </article>
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
