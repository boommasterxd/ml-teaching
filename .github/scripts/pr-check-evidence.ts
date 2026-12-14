import { type Job, type Run, isJob, isPage, isRun } from './evidence-payload.ts';
import { appendFileSync, readFileSync } from 'node:fs';
import type { CiRevisions } from './plan-ci.ts';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const sha = /^[a-f0-9]{40}$/;
const githubApiOrigin = 'https://api.github.com';
const dotSegment = /(?:^|\/)\.{1,2}(?:\/|$)/;
const maxCandidateRuns = 5;
const lookupLimits = {
  ci: { checks: 49, requests: 55, duration: 4 * 60_000 },
  gitleaks: { checks: 13, requests: 17, duration: 60_000 },
} as const;
const workflows = { ci: 'CI', gitleaks: 'gitleaks' } as const;
const checkBaseBranches = new Set(['main', 'bachelor-thesis']);
const activeStatuses = new Set(['queued', 'requested', 'pending', 'in_progress']);
type Workflow = keyof typeof workflows;
type ReadEvidence = (path: string) => Promise<unknown>;
type Proof = 'verified' | 'reused' | 'unverified';

class EvidenceLookupError extends Error {}

interface EvidenceRequest {
  workflow: Workflow;
  repository: string;
  pullRequest: number;
  baseBranch: string;
  revisions: CiRevisions;
  runId: number;
  runNumber: number;
}

export function isTextOnlyEdit(
  event: unknown,
): event is { action: 'edited'; changes: object; number?: unknown } {
  if (event === null || typeof event !== 'object' || !('action' in event)) {
    return false;
  }
  if (event.action !== 'edited' || !('changes' in event)) {
    return false;
  }
  const { changes } = event;
  if (!changes || typeof changes !== 'object') {
    return false;
  }
  const fields = Object.entries(changes);
  return (
    fields.length > 0 &&
    fields.every(([key, value]) => {
      if (key !== 'title' && key !== 'body') {
        return false;
      }
      if (!value || typeof value !== 'object' || !('from' in value)) {
        return false;
      }
      return typeof value.from === 'string' || (key === 'body' && value.from === null);
    })
  );
}

export function canReuseCheckEvidence(
  event: unknown,
  env: Pick<NodeJS.ProcessEnv, 'GITHUB_EVENT_NAME' | 'GITHUB_RUN_ATTEMPT'> = {
    GITHUB_EVENT_NAME: process.env.GITHUB_EVENT_NAME,
    GITHUB_RUN_ATTEMPT: process.env.GITHUB_RUN_ATTEMPT,
  },
): event is { number?: unknown } {
  return (
    env.GITHUB_EVENT_NAME === 'pull_request' &&
    env.GITHUB_RUN_ATTEMPT === '1' &&
    isTextOnlyEdit(event)
  );
}

function isPositiveInteger(value: number) {
  return Number.isSafeInteger(value) && value > 0;
}

export async function hasCheckEvidence(
  request: EvidenceRequest,
  get: ReadEvidence,
  wait: (milliseconds: number) => Promise<void> = delay,
  reportFallback?: (reason: string) => void,
) {
  const { workflow, revisions, pullRequest, baseBranch, runId, runNumber } = request;
  if (
    !checkBaseBranches.has(baseBranch) ||
    !Object.values(revisions).every((value) => sha.test(value)) ||
    ![pullRequest, runId, runNumber].every(isPositiveInteger)
  ) {
    reportFallback?.('The pull request run identity was incomplete.');
    return false;
  }

  const identity = `${revisions.base} ${revisions.head} ${revisions.merge}`;
  const { checks, requests, duration } = lookupLimits[workflow];
  const deadline = performance.now() + duration;
  let remainingRequests: number = requests;
  const boundedGet: ReadEvidence = (path) => {
    if (remainingRequests === 0 || performance.now() >= deadline) {
      throw new EvidenceLookupError('The evidence lookup budget was exhausted.');
    }
    remainingRequests--;
    return get(path);
  };
  async function poll(check: number): Promise<boolean> {
    const result = await findCheckEvidence(request, identity, boundedGet);
    const remaining = deadline - performance.now();
    if (remaining <= 0) {
      throw new EvidenceLookupError('The evidence lookup budget was exhausted.');
    }
    if (result === 'verified') {
      return true;
    }
    if (result === 'missing' && check === 0) {
      await wait(2000);
    } else if (result === 'active' && check + 1 < checks) {
      await wait(Math.min(5000, remaining));
    } else {
      return false;
    }
    return poll(check + 1);
  }
  try {
    if (await poll(0)) {
      return true;
    }
  } catch (error) {
    reportFallback?.(
      error instanceof EvidenceLookupError ? error.message : 'GitHub evidence could not be read.',
    );
    return false;
  }
  reportFallback?.('No current successful attempt could be verified.');
  return false;
}

function matchesWorkflow(run: Run, request: EvidenceRequest) {
  const { workflow, repository, revisions } = request;
  return (
    run.event === 'pull_request' &&
    run.repository?.full_name === repository &&
    run.path.split('@', 1)[0] === `.github/workflows/${workflow}.yml` &&
    run.head_sha === revisions.head &&
    [run.id, run.run_number, run.run_attempt, run.workflow_id].every(isPositiveInteger)
  );
}

function matchesPullRequest(run: Run, request: EvidenceRequest) {
  const { pullRequest, baseBranch, revisions } = request;
  return (
    matchesWorkflow(run, request) &&
    Array.isArray(run.pull_requests) &&
    run.pull_requests.some(
      ({ number, base, head }) =>
        number === pullRequest &&
        base.ref === baseBranch &&
        base.sha === revisions.base &&
        head.sha === revisions.head,
    )
  );
}

function isCompleteRunPage(runs: Run[], count: number) {
  return (
    Array.isArray(runs) &&
    count === runs.length &&
    runs.length <= maxCandidateRuns &&
    new Set(runs.map((run) => run.id)).size === runs.length &&
    new Set(runs.map((run) => run.run_number)).size === runs.length &&
    new Set(runs.map((run) => run.workflow_id)).size <= 1
  );
}

function classifyRun(run: Run, request: EvidenceRequest) {
  const { runId, runNumber, pullRequest } = request;
  if (run.id === runId || run.run_number === runNumber) {
    return run.id === runId && run.run_number === runNumber ? 'skip' : 'unverified';
  }
  // Missing PR ownership may hide newer negative evidence for this revision.
  if (!Array.isArray(run.pull_requests) || run.pull_requests.length === 0) {
    return 'unverified';
  }
  if (
    run.pull_requests.every(({ number }) => isPositiveInteger(number) && number !== pullRequest)
  ) {
    const namedPr = /^(?:Check|Metadata) PR (?<number>\d+) revisions /.exec(run.display_title)
      ?.groups?.number;
    return namedPr === String(pullRequest) ? 'unverified' : 'skip';
  }
  return matchesPullRequest(run, request) ? 'candidate' : 'unverified';
}

async function readCandidateRuns(request: EvidenceRequest, get: ReadEvidence) {
  const { workflow, revisions } = request;
  const filters = `event=pull_request&head_sha=${revisions.head}&per_page=${maxCandidateRuns}`;
  const page = await get(`workflows/${workflow}.yml/runs?${filters}`);
  if (!isPage(page) || !Array.isArray(page.workflow_runs) || !page.workflow_runs.every(isRun)) {
    return null;
  }
  const { workflow_runs: runs, total_count: count } = page;
  if (!isCompleteRunPage(runs, count) || !runs.every((run) => matchesWorkflow(run, request))) {
    return null;
  }
  return runs.toSorted((left, right) => right.run_number - left.run_number);
}

function sameCandidate(left: Run, right: Run, request: EvidenceRequest) {
  return (
    left.id === right.id &&
    left.run_number === right.run_number &&
    left.run_attempt === right.run_attempt &&
    left.workflow_id === right.workflow_id &&
    left.status === right.status &&
    left.conclusion === right.conclusion &&
    left.display_title === right.display_title &&
    classifyRun(left, request) === classifyRun(right, request)
  );
}

async function findCheckEvidence(request: EvidenceRequest, identity: string, get: ReadEvidence) {
  const { pullRequest } = request;
  const candidates = await readCandidateRuns(request, get);
  if (!candidates) {
    return 'unverified';
  }

  const codeRunName = `Check PR ${pullRequest} revisions ${identity}`;
  const metadataRunName = `Metadata PR ${pullRequest} revisions ${identity}`;

  async function inspect(index: number): Promise<'verified' | 'missing' | 'active' | 'unverified'> {
    const run = candidates?.[index];
    if (!run || !candidates) {
      return 'missing';
    }
    const disposition = classifyRun(run, request);
    if (disposition === 'skip') {
      return inspect(index + 1);
    }
    if (disposition === 'unverified') {
      return 'unverified';
    }
    const isCodeRun = run.display_title === codeRunName;
    // Code checks use a separate concurrency group, so even a later code run
    // can make progress. Waiting on another metadata run can block its start.
    if (isCodeRun && activeStatuses.has(run.status) && run.conclusion === null) {
      return 'active';
    }
    if (run.status !== 'completed' || run.conclusion !== 'success') {
      return 'unverified';
    }
    if (!isCodeRun && run.display_title !== metadataRunName) {
      return 'unverified';
    }
    const proof = await inspectRun(run, request, identity, isCodeRun, get);
    if (proof === 'unverified') {
      return proof;
    }
    if (proof === 'verified') {
      const current = await readCandidateRuns(request, get);
      return current?.length === candidates.length &&
        current.every((candidate, position) =>
          sameCandidate(candidate, candidates[position], request),
        )
        ? 'verified'
        : 'unverified';
    }
    return inspect(index + 1);
  }
  return inspect(0);
}

function jobProof(job: Job, identity: string, isCodeRun: boolean): Proof {
  const markers = job.steps?.filter(
    (step) => step.conclusion === 'success' && /^(?:Verified|Reused) PR revisions /.test(step.name),
  );
  if (markers?.length !== 1 || !isFresh(markers[0])) {
    return 'unverified';
  }
  const [{ name }] = markers;
  if (name === `Verified PR revisions ${identity}`) {
    return 'verified';
  }
  if (!isCodeRun && name === `Reused PR revisions ${identity}`) {
    return 'reused';
  }
  return 'unverified';
}

async function inspectRun(
  run: Run,
  request: EvidenceRequest,
  identity: string,
  isCodeRun: boolean,
  get: ReadEvidence,
): Promise<Proof> {
  const page = await get(`runs/${run.id}/attempts/${run.run_attempt}/jobs?per_page=100`);
  if (!isPage(page)) {
    return 'unverified';
  }
  const { jobs, total_count: count } = page;
  if (!Array.isArray(jobs) || count !== jobs.length || jobs.length > 100 || !jobs.every(isJob)) {
    return 'unverified';
  }
  const required = jobs.filter((job) => job.name === workflows[request.workflow]);
  const [job] = required;
  if (required.length !== 1 || job?.status !== 'completed' || job.conclusion !== 'success') {
    return 'unverified';
  }
  const proof = jobProof(job, identity, isCodeRun);
  if (proof === 'unverified') {
    return proof;
  }
  return (await isCurrentSuccessfulAttempt(run, request, get)) ? proof : 'unverified';
}

async function isCurrentSuccessfulAttempt(run: Run, request: EvidenceRequest, get: ReadEvidence) {
  const latest = await get(`runs/${run.id}`);
  if (!isRun(latest)) {
    return false;
  }
  return (
    latest.id === run.id &&
    latest.workflow_id === run.workflow_id &&
    latest.run_number === run.run_number &&
    latest.run_attempt === run.run_attempt &&
    latest.display_title === run.display_title &&
    latest.status === 'completed' &&
    latest.conclusion === 'success' &&
    matchesPullRequest(latest, request)
  );
}

function isFresh(step: { completed_at: string | null }) {
  if (!step.completed_at) {
    return false;
  }
  const age = Date.now() - Date.parse(step.completed_at);
  return age >= 0 && age < 7 * 24 * 60 * 60 * 1000;
}

export function readEvent(): unknown {
  const path = process.env.GITHUB_EVENT_PATH;
  if (!path) {
    return null;
  }
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return null;
  }
}

function reportEvidenceFallback(reason: string) {
  console.warn(`PR check evidence unavailable. ${reason} Running regular checks.`);
}

function evidenceUrl(repository: string, path: string) {
  const prefix = `/repos/${repository}/actions/`;
  const [endpoint] = path.split('?', 1);
  const pathname = `${prefix}${endpoint}`;
  const url = new URL(`${prefix}${path}`, githubApiOrigin);
  if (
    !/^[\w.-]+(?:\/[\w.-]+)*$/.test(endpoint) ||
    dotSegment.test(pathname) ||
    url.origin !== githubApiOrigin ||
    url.pathname !== pathname ||
    url.hash
  ) {
    throw new EvidenceLookupError('The GitHub evidence endpoint was invalid.');
  }
  return url;
}

async function readGitHubEvidence(repository: string, path: string, token: string) {
  const response = await fetch(evidenceUrl(repository, path), {
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'Cache-Control': 'no-cache',
    },
    cache: 'no-cache',
    redirect: 'error',
    signal: AbortSignal.timeout(3000),
  });
  if (response.status !== 200) {
    throw new EvidenceLookupError('GitHub rejected the evidence request.');
  }
  const age = response.headers.get('Age');
  const received = Date.now() - Date.parse(response.headers.get('Date') ?? '');
  if (age !== null || !(Math.abs(received) < 15_000)) {
    throw new EvidenceLookupError('The GitHub evidence response was not fresh.');
  }
  return response.json();
}

export async function reusableCheck(workflow: Workflow, revisions: CiRevisions) {
  const event = readEvent();
  if (!canReuseCheckEvidence(event)) {
    return false;
  }
  const repository = process.env.GITHUB_REPOSITORY ?? '';
  if (
    typeof event.number !== 'number' ||
    !/^[\w.-]+\/[\w.-]+$/.test(repository) ||
    dotSegment.test(repository)
  ) {
    reportEvidenceFallback('The pull request or repository identity was invalid.');
    return false;
  }
  const token = process.env.PR_CHECK_EVIDENCE_TOKEN;
  if (!token) {
    reportEvidenceFallback('The GitHub job token was unavailable.');
    return false;
  }
  return hasCheckEvidence(
    {
      workflow,
      repository,
      pullRequest: event.number,
      baseBranch: process.env.GITHUB_BASE_REF ?? '',
      revisions,
      runId: Number(process.env.GITHUB_RUN_ID),
      runNumber: Number(process.env.GITHUB_RUN_NUMBER),
    },
    (path) => readGitHubEvidence(repository, path, token),
    delay,
    reportEvidenceFallback,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const reused = await reusableCheck('gitleaks', {
    base: process.env.CHANGE_BASE_SHA ?? '',
    head: process.env.CHANGE_HEAD_SHA ?? '',
    merge: process.env.CHANGE_MERGE_SHA ?? '',
  });
  const output = process.env.GITHUB_OUTPUT;
  if (!output) {
    throw new Error('Required check evidence needs a workflow output.');
  }
  appendFileSync(output, `reused=${reused}\n`);
}
