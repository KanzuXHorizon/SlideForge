import { randomUUID } from 'node:crypto';
import { StudioError } from '@slideforge/contracts';

export type JobStatus = 'running' | 'completed' | 'failed' | 'cancelled';
export type JobProgress = {
  completed: number;
  total: number;
  slideTitle?: string;
};
export type JobRecord = {
  id: string;
  kind: string;
  requestId: string;
  status: JobStatus;
  progress?: JobProgress;
  result?: unknown;
  issue?: string;
};

export class JobManager {
  private readonly jobs = new Map<string, JobRecord>();
  private readonly byRequest = new Map<string, string>();

  create(kind: string, requestId: string): JobRecord {
    const existingId = this.byRequest.get(requestId);
    if (existingId) return this.get(existingId);
    const job: JobRecord = { id: randomUUID(), kind, requestId, status: 'running' };
    this.jobs.set(job.id, job);
    this.byRequest.set(requestId, job.id);
    return job;
  }

  updateProgress(id: string, progress: JobProgress): JobRecord {
    const job = this.get(id);
    if (job.status === 'running') job.progress = progress;
    return job;
  }

  isCancelled(id: string): boolean {
    return this.jobs.get(id)?.status === 'cancelled';
  }

  complete(id: string, result: unknown): JobRecord {
    const job = this.get(id);
    if (job.status === 'cancelled') return job;
    job.status = 'completed';
    job.result = result;
    return job;
  }

  fail(id: string, issue: string): JobRecord {
    const job = this.get(id);
    if (job.status === 'cancelled') return job;
    job.status = 'failed';
    job.issue = issue;
    return job;
  }

  cancel(id: string): JobRecord {
    const job = this.get(id);
    if (job.status === 'running') job.status = 'cancelled';
    return job;
  }

  get(id: string): JobRecord {
    const found = this.jobs.get(id);
    if (!found) throw new StudioError('missing', 'Job not found.');
    return found;
  }
}
