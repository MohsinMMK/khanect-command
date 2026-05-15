import type { JobRun } from '../api';

export function JobStatusPanel({ jobs }: { jobs: JobRun[] }) {
  return (
    <section className="dashboard-card">
      <h2>Jobs</h2>
      {jobs.length === 0 && <p className="muted">No jobs yet.</p>}
      {jobs.map((job) => (
        <article className="job-row" key={job.id}>
          <div>
            <strong>{job.job_type}</strong>
            <p>{job.provider || 'local'}</p>
          </div>
          <span className="badge" data-status={job.status}>{job.status}</span>
          {job.last_error && <p className="error">{job.last_error}</p>}
        </article>
      ))}
    </section>
  );
}
