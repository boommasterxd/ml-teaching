// @ts-check
/** @import { CiRevisions, Job, Run, Proof, Workflow, EvidenceRequest, ReadEvidence } from "./ci-types.d.ts" */
import { isJob, isPage, isRun } from './evidence-payload.mjs';
import { setTimeout as delay } from 'node:timers/promises';
import { readFileSync } from 'node:fs';
const sha = /^[a-f0-9]{40}$/;
const githubApiOrigin = 'https://api.github.com';
const dotSegment = /(?:^|\/)\.{1,2}(?:\/|$)/;
const maxCandidateRuns = 5;
const lookupLimits = /** @type {const} */ ({
  ci: { checks: 49, requests: 55, duration: 4 * 60_000 },
  gitleaks: { checks: 13, requests: 17, duration: 60_000 },
});
const workflows = /** @type {const} */ ({ ci: 'CI', gitleaks: 'gitleaks' });
const activeStatuses = new Set(['queued', 'requested', 'pending', 'in_progress']);
class EvidenceLookupError extends Error {}
/**
 * @param {unknown} event
 * @returns {event is { action: 'edited'; changes: object; number?: unknown }}
 */
export function isTextOnlyEdit(event) {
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
/**
 * @param {unknown} event
 * @param {Pick<NodeJS.ProcessEnv, 'GITHUB_EVENT_NAME' | 'GITHUB_RUN_ATTEMPT'>} [env]
 * @returns {event is { number?: unknown }}
 */
export function canReuseCheckEvidence(
  event,
  env = {
    GITHUB_EVENT_NAME: process.env.GITHUB_EVENT_NAME,
    GITHUB_RUN_ATTEMPT: process.env.GITHUB_RUN_ATTEMPT,
  },
) {
  return (
    env.GITHUB_EVENT_NAME === 'pull_request' &&
    env.GITHUB_RUN_ATTEMPT === '1' &&
    isTextOnlyEdit(event)
  );
}
/**
 * @param {number} value
 */
function isPositiveInteger(value) {
  return Number.isSafeInteger(value) && value > 0;
}
/**
 * @param {EvidenceRequest} request
 * @param {ReadEvidence} get
 * @param {(milliseconds: number) => Promise<void>} [wait]
 * @param {(reason: string) => void} [reportFallback]
 */
export async function hasCheckEvidence(request, get, wait = delay, reportFallback) {
  const { workflow, revisions, pullRequest, runId, runNumber } = request;
  if (
    !Object.values(revisions).every((value) => sha.test(value)) ||
    ![pullRequest, runId, runNumber].every(isPositiveInteger)
  ) {
    reportFallback?.('The pull request run identity was incomplete.');
    return false;
  }
  const identity = `${revisions.base} ${revisions.head} ${revisions.merge}`;
  const { checks, requests, duration } = lookupLimits[workflow];
  const deadline = performance.now() + duration;
  /** @type {number} */
  let remainingRequests = requests;
  /** @type {ReadEvidence} */
  const boundedGet = (path) => {
    if (remainingRequests === 0 || performance.now() >= deadline) {
      throw new EvidenceLookupError('The evidence lookup budget was exhausted.');
    }
    remainingRequests--;
    return get(path);
  };
  /**
   * @param {number} check
   * @returns {Promise<boolean>}
   */
  async function poll(check) {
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
/**
 * @param {Run} run
 * @param {EvidenceRequest} request
 */
function matchesWorkflow(run, request) {
  const { workflow, repository, revisions } = request;
  return (
    run.event === 'pull_request' &&
    run.repository?.full_name === repository &&
    run.path.split('@', 1)[0] === `.github/workflows/${workflow}.yml` &&
    run.head_sha === revisions.head &&
    [run.id, run.run_number, run.run_attempt, run.workflow_id].every(isPositiveInteger)
  );
}
/**
 * @param {Run} run
 * @param {EvidenceRequest} request
 */
function matchesPullRequest(run, request) {
  const { pullRequest, revisions } = request;
  return (
    matchesWorkflow(run, request) &&
    Array.isArray(run.pull_requests) &&
    run.pull_requests.some(
      ({ number, base, head }) =>
        number === pullRequest &&
        base.ref === 'main' &&
        base.sha === revisions.base &&
        head.sha === revisions.head,
    )
  );
}
/**
 * @param {Run[]} runs
 * @param {number} count
 */
function isCompleteRunPage(runs, count) {
  return (
    Array.isArray(runs) &&
    count === runs.length &&
    runs.length <= maxCandidateRuns &&
    new Set(runs.map((run) => run.id)).size === runs.length &&
    new Set(runs.map((run) => run.run_number)).size === runs.length &&
    new Set(runs.map((run) => run.workflow_id)).size <= 1
  );
}
/**
 * @param {Run} run
 * @param {EvidenceRequest} request
 */
function classifyRun(run, request) {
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
/**
 * @param {EvidenceRequest} request
 * @param {ReadEvidence} get
 */
async function readCandidateRuns(request, get) {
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
/**
 * @param {Run} left
 * @param {Run} right
 * @param {EvidenceRequest} request
 */
function sameCandidate(left, right, request) {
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
/**
 * @param {EvidenceRequest} request
 * @param {string} identity
 * @param {ReadEvidence} get
 */
async function findCheckEvidence(request, identity, get) {
  const { pullRequest } = request;
  const candidates = await readCandidateRuns(request, get);
  if (!candidates) {
    return 'unverified';
  }
  const codeRunName = `Check PR ${pullRequest} revisions ${identity}`;
  const metadataRunName = `Metadata PR ${pullRequest} revisions ${identity}`;
  /**
   * @param {number} index
   * @returns {Promise<'verified' | 'missing' | 'active' | 'unverified'>}
   */
  async function inspect(index) {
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
/**
 * @param {Job} job
 * @param {string} identity
 * @param {boolean} isCodeRun
 * @returns {Proof}
 */
function jobProof(job, identity, isCodeRun) {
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
/**
 * @param {Run} run
 * @param {EvidenceRequest} request
 * @param {string} identity
 * @param {boolean} isCodeRun
 * @param {ReadEvidence} get
 * @returns {Promise<Proof>}
 */
async function inspectRun(run, request, identity, isCodeRun, get) {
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
/**
 * @param {Run} run
 * @param {EvidenceRequest} request
 * @param {ReadEvidence} get
 */
async function isCurrentSuccessfulAttempt(run, request, get) {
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
/**
 * @param {{ completed_at: string | null }} step
 */
function isFresh(step) {
  if (!step.completed_at) {
    return false;
  }
  const age = Date.now() - Date.parse(step.completed_at);
  return age >= 0 && age < 7 * 24 * 60 * 60 * 1000;
}
/**
 * @returns {unknown}
 */
export function readEvent() {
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
/**
 * @param {string} reason
 */
function reportEvidenceFallback(reason) {
  console.warn(`PR check evidence unavailable. ${reason} Running regular checks.`);
}
/**
 * @param {string} repository
 * @param {string} path
 */
function evidenceUrl(repository, path) {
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
/**
 * @param {string} repository
 * @param {string} path
 * @param {string} token
 */
async function readGitHubEvidence(repository, path, token) {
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
/**
 * @param {Workflow} workflow
 * @param {CiRevisions} revisions
 */
export async function reusableCheck(workflow, revisions) {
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
      revisions,
      runId: Number(process.env.GITHUB_RUN_ID),
      runNumber: Number(process.env.GITHUB_RUN_NUMBER),
    },
    (path) => readGitHubEvidence(repository, path, token),
    delay,
    reportEvidenceFallback,
  );
}
