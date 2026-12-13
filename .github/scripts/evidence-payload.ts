export interface Run {
  id: number;
  run_number: number;
  run_attempt: number;
  workflow_id: number;
  head_sha: string;
  event: string;
  path: string;
  display_title: string;
  status: string;
  conclusion: string | null;
  repository: { full_name: string };
  pull_requests: Array<{
    number: number;
    head: { sha: string };
    base: { sha: string; ref: string };
  }>;
}

export interface Job {
  name: string;
  status: string;
  conclusion: string | null;
  steps?: Array<{ name: string; conclusion: string | null; completed_at: string | null }>;
}

function record(input: unknown): input is Record<string, unknown> {
  return input !== null && typeof input === 'object' && !Array.isArray(input);
}
function nullableString(input: unknown) {
  return input === null || typeof input === 'string';
}
function isPullRequest(input: unknown) {
  return (
    record(input) &&
    typeof input.number === 'number' &&
    record(input.head) &&
    typeof input.head.sha === 'string' &&
    record(input.base) &&
    typeof input.base.sha === 'string' &&
    typeof input.base.ref === 'string'
  );
}
export function isRun(input: unknown): input is Run {
  if (!record(input)) {
    return false;
  }
  return (
    ['id', 'run_number', 'run_attempt', 'workflow_id'].every(
      (key) => typeof input[key] === 'number',
    ) &&
    ['head_sha', 'event', 'path', 'display_title', 'status'].every(
      (key) => typeof input[key] === 'string',
    ) &&
    nullableString(input.conclusion) &&
    record(input.repository) &&
    typeof input.repository.full_name === 'string' &&
    Array.isArray(input.pull_requests) &&
    input.pull_requests.every(isPullRequest)
  );
}
function isStep(input: unknown) {
  return (
    record(input) &&
    typeof input.name === 'string' &&
    nullableString(input.conclusion) &&
    nullableString(input.completed_at)
  );
}
export function isJob(input: unknown): input is Job {
  return (
    record(input) &&
    typeof input.name === 'string' &&
    typeof input.status === 'string' &&
    nullableString(input.conclusion) &&
    (input.steps === undefined || (Array.isArray(input.steps) && input.steps.every(isStep)))
  );
}
export function isPage(input: unknown): input is Record<string, unknown> & { total_count: number } {
  return record(input) && typeof input.total_count === 'number';
}
