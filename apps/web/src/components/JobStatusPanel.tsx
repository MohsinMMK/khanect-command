import type { JobRun } from '../api';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export function JobStatusPanel({ jobs }: { jobs: JobRun[] }) {
  return (
    <Card className="dashboard-card">
      <CardHeader>
        <CardTitle>Jobs</CardTitle>
        <CardDescription>Async worker state for meeting commands and artifacts.</CardDescription>
      </CardHeader>
      <CardContent>
        {jobs.length === 0 && <p className="muted">No jobs yet.</p>}
        {jobs.map((job) => (
          <article className="job-row" key={job.id}>
            <div>
              <strong>{job.job_type}</strong>
              <p>{job.provider || 'local'}</p>
            </div>
            <Badge data-status={job.status}>{job.status}</Badge>
            {job.last_error && <p className="error">{job.last_error}</p>}
          </article>
        ))}
      </CardContent>
    </Card>
  );
}
