import type { JobRun } from '../api';
import { HugeiconsIcon } from '@hugeicons/react';
import { WorkflowSquare03Icon } from '@hugeicons/core-free-icons';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';

export function JobStatusPanel({ jobs }: { jobs: JobRun[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle><span className="inline-flex items-center gap-2"><HugeiconsIcon icon={WorkflowSquare03Icon} size={18} /> Jobs</span></CardTitle>
        <CardDescription>Async worker state for meeting commands and artifacts.</CardDescription>
      </CardHeader>
      <CardContent>
        {jobs.length === 0 && (
          <Empty>
            <EmptyMedia variant="icon"><HugeiconsIcon icon={WorkflowSquare03Icon} size={24} /></EmptyMedia>
            <EmptyHeader>
              <EmptyTitle>No jobs yet</EmptyTitle>
              <EmptyDescription>Async worker jobs appear here.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
        {jobs.map((job) => (
          <article className="mt-3 grid gap-3 rounded-lg border p-3 md:grid-cols-[minmax(0,1fr)_auto]" key={job.id}>
            <div>
              <strong><HugeiconsIcon icon={WorkflowSquare03Icon} size={14} /> {job.job_type}</strong>
              <p>{job.provider || 'local'}</p>
            </div>
            <Badge data-status={job.status}>{job.status}</Badge>
            {job.last_error && <p className="text-destructive">{job.last_error}</p>}
          </article>
        ))}
      </CardContent>
    </Card>
  );
}
