import { FormEvent, useState } from 'react';
import { AiBrain01Icon, AiFileIcon, AlertDiamondIcon, Cancel01Icon, CheckmarkCircle01Icon, ChartEvaluationIcon, Message02Icon, SentIcon, ShieldUserIcon, StairsIcon, TimeQuarterPassIcon, WorkflowSquare03Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import type { AgentActivity, ApprovalRequest, MemoryProposal, SimulationOutput, ToolCall, WorkflowRun } from '../api';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group';
import { Progress, ProgressLabel } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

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

type WorkflowType = 'war_room' | 'future_simulation' | 'stakeholder_panel' | 'memory_mint' | 'artifact_pack';

const workflowOptions: Array<{ value: WorkflowType; label: string; description: string }> = [
  { value: 'war_room', label: 'War Room', description: 'Parallel critique, simulation, memory, and action prep.' },
  { value: 'future_simulation', label: 'Future Simulator', description: 'Best, likely, and failure-case outcome modeling.' },
  { value: 'stakeholder_panel', label: 'Stakeholder Panel', description: 'Customer, security, ops, finance, and engineering objections.' },
  { value: 'memory_mint', label: 'Memory Mint', description: 'Durable-memory proposals that wait for approval.' },
  { value: 'artifact_pack', label: 'Artifact Pack', description: 'Decision maps, charts, and briefing pack drafts.' },
];

function renderOutputValue(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map(renderOutputValue).filter(Boolean).join(' ');
  if (typeof value === 'object') return Object.values(value as Record<string, unknown>).map(renderOutputValue).filter(Boolean).join(' ');
  return String(value);
}

function workflowLabel(value: string): string {
  return workflowOptions.find((item) => item.value === value)?.label ?? value.replace(/_/g, ' ');
}

export function AgentWarRoomPanel({ workflows, toolCalls, agentActivity, approvalRequests, memoryProposals, simulationOutputs, onStartWorkflow, onResolveApproval, busy = false }: Props) {
  const [prompt, setPrompt] = useState('');
  const [workflowType, setWorkflowType] = useState<WorkflowType>('war_room');
  const [approvalReasons, setApprovalReasons] = useState<Record<string, string>>({});
  const pendingApprovals = approvalRequests.filter((approval) => approval.status === 'pending');
  const latestWorkflow = workflows[0];
  const confidence = agentActivity.length ? Math.round(agentActivity.reduce((total, item) => total + item.confidence, 0) / agentActivity.length * 100) : 0;
  const hasFailures = workflows.some((workflow) => workflow.status === 'failed') || agentActivity.some((item) => item.status === 'failed');
  const activityStatus = hasFailures ? 'Attention needed' : pendingApprovals.length ? 'Awaiting approval' : workflows.length ? 'Approve-to-act queue clear' : 'Standing by';

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!prompt.trim() || busy) return;
    await onStartWorkflow(workflowType, prompt.trim());
    setPrompt('');
  }

  async function resolve(approval: ApprovalRequest, decision: 'approved' | 'rejected') {
    await onResolveApproval(approval.id, decision, approvalReasons[approval.id] ?? '');
  }

  return (
    <TooltipProvider>
    <Card>
      <CardHeader>
        <CardDescription>Agno agentic workflows</CardDescription>
        <CardTitle className="flex items-center gap-2 text-xl">
          <HugeiconsIcon icon={AiBrain01Icon} data-icon="inline-start" />
          <h2>Agent War Room</h2>
        </CardTitle>
        <CardDescription>Parallel agents critique, simulate, draft, and prepare actions while external changes stay approval-gated.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <Alert variant={hasFailures ? 'destructive' : 'default'}>
          <HugeiconsIcon icon={hasFailures ? AlertDiamondIcon : ShieldUserIcon} data-icon="inline-start" />
          <AlertTitle>{activityStatus}</AlertTitle>
          <AlertDescription>
            {pendingApprovals.length ? `${pendingApprovals.length} prepared action${pendingApprovals.length === 1 ? '' : 's'} need a human decision before anything durable changes.` : 'Agents can draft and challenge automatically; durable memory and business actions remain gated.'}
          </AlertDescription>
        </Alert>

        <form onSubmit={submit}>
          <FieldGroup className="gap-4">
            <Field>
              <FieldLabel><span className="inline-flex items-center gap-1.5"><HugeiconsIcon icon={WorkflowSquare03Icon} size={14} /> Workflow mode</span></FieldLabel>
              <ToggleGroup
                value={[workflowType]}
                onValueChange={(value) => {
                  const nextValue = Array.isArray(value) ? value[0] : value;
                  if (nextValue) setWorkflowType(nextValue as WorkflowType);
                }}
                variant="outline"
                size="sm"
                spacing={1}
                className="flex w-full flex-wrap"
              >
                {workflowOptions.map((option) => (
                  <Tooltip key={option.value}>
                    <TooltipTrigger render={<ToggleGroupItem value={option.value}>{option.label}</ToggleGroupItem>} />
                    <TooltipContent>{option.description}</TooltipContent>
                  </Tooltip>
                ))}
              </ToggleGroup>
              <FieldDescription>{workflowOptions.find((option) => option.value === workflowType)?.description}</FieldDescription>
            </Field>
            <Field>
              <FieldLabel><span className="inline-flex items-center gap-1.5"><HugeiconsIcon icon={Message02Icon} size={14} /> Team prompt</span></FieldLabel>
              <InputGroup>
                <InputGroupInput value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder="Ask agent team what to evaluate" disabled={busy} />
                <InputGroupAddon align="inline-end">
                  <InputGroupButton type="submit" variant="default" disabled={busy || !prompt.trim()}>
                    <HugeiconsIcon icon={SentIcon} data-icon="inline-start" />
                    Run workflow
                  </InputGroupButton>
                </InputGroupAddon>
              </InputGroup>
            </Field>
          </FieldGroup>
        </form>

        <div className="grid gap-2 md:grid-cols-4">
          <div className="rounded-2xl border bg-muted/30 p-3">
            <p className="text-muted-foreground text-sm"><HugeiconsIcon icon={WorkflowSquare03Icon} size={14} /> Latest workflow</p>
            <p className="font-medium">{latestWorkflow ? workflowLabel(latestWorkflow.workflow_type) : 'none'}</p>
          </div>
          <div className="rounded-2xl border bg-muted/30 p-3">
            <p className="text-muted-foreground text-sm"><HugeiconsIcon icon={StairsIcon} size={14} /> Team steps</p>
            <p className="font-medium">{toolCalls.length}</p>
          </div>
          <div className="rounded-2xl border bg-muted/30 p-3">
            <p className="text-muted-foreground text-sm"><HugeiconsIcon icon={CheckmarkCircle01Icon} size={14} /> Approvals</p>
            <p className="font-medium">{pendingApprovals.length} pending</p>
          </div>
          <div className="rounded-2xl border bg-muted/30 p-3">
            <Progress value={confidence}>
              <ProgressLabel><HugeiconsIcon icon={ChartEvaluationIcon} size={14} /> Confidence</ProgressLabel>
            </Progress>
            <p className="text-muted-foreground text-sm tabular-nums">{confidence}% average</p>
          </div>
        </div>

        <Separator />

        <ScrollArea className="h-[34rem] pr-3">
          <div className="flex flex-col gap-3">
            {agentActivity.length === 0 && (
              <Empty>
                <EmptyMedia variant="icon"><HugeiconsIcon icon={AiBrain01Icon} size={24} /></EmptyMedia>
                <EmptyHeader>
                  <EmptyTitle>No agent team run yet</EmptyTitle>
                  <EmptyDescription>Start War Room to create auditable parallel agent activity.</EmptyDescription>
                </EmptyHeader>
              </Empty>
            )}
            {agentActivity.map((item) => (
              <article className="grid gap-3 rounded-2xl border bg-card/60 p-3" key={`${item.workflow}-${item.tool_call_id}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge>{item.agent}</Badge>
                  <Badge variant="outline">{item.status}</Badge>
                  {item.requires_approval && <Badge variant="secondary">approval gated</Badge>}
                </div>
                <div className="flex items-start gap-2">
                  <HugeiconsIcon icon={ChartEvaluationIcon} data-icon="inline-start" />
                  <strong>{item.current_task}</strong>
                </div>
                <p className="text-muted-foreground">{renderOutputValue(item.output)}</p>
                <Progress value={Math.round(item.confidence * 100)}>
                  <ProgressLabel>{item.agent} confidence</ProgressLabel>
                </Progress>
                <small className="text-muted-foreground tabular-nums">{Math.round(item.confidence * 100)}%</small>
              </article>
            ))}

            {simulationOutputs.flatMap((output) => output.scenarios.map((scenario) => (
              <article className="grid gap-1 rounded-2xl border bg-muted/20 p-3" key={`${output.workflow}-${scenario.name}`}>
                <div className="flex items-center gap-2">
                  <HugeiconsIcon icon={TimeQuarterPassIcon} data-icon="inline-start" />
                  <Badge variant="outline">{workflowLabel(output.workflow_type)}</Badge>
                </div>
                <strong>{scenario.name}</strong>
                <p>{scenario.outcome}</p>
                <p className="text-muted-foreground">{scenario.risk}</p>
              </article>
            )))}

            {memoryProposals.map((proposal) => (
              <article className="grid gap-2 rounded-2xl border bg-muted/20 p-3" key={proposal.id}>
                <div className="flex flex-wrap items-center gap-2">
                  <HugeiconsIcon icon={AiFileIcon} data-icon="inline-start" />
                  <Badge variant="outline">{proposal.status}</Badge>
                  <Badge variant="secondary">{proposal.sensitivity}</Badge>
                </div>
                <strong>Memory proposal</strong>
                <p>{proposal.fact}</p>
                <small className="text-muted-foreground">{proposal.source} · {proposal.scope} · confidence {Math.round(proposal.confidence * 100)}%</small>
              </article>
            ))}

            {pendingApprovals.map((approval) => (
              <article className="grid gap-3 rounded-2xl border bg-card p-3" key={approval.id}>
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
                  <Button type="button" onClick={() => resolve(approval, 'approved')} disabled={busy}><HugeiconsIcon icon={CheckmarkCircle01Icon} size={16} /> Approve</Button>
                  <Button type="button" variant="outline" onClick={() => resolve(approval, 'rejected')} disabled={busy}><HugeiconsIcon icon={Cancel01Icon} size={16} /> Reject</Button>
                </div>
              </article>
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
    </TooltipProvider>
  );
}
