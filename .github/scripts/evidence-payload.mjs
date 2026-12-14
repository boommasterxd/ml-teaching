// @ts-check
/** @import { Job, Run } from "./ci-types.d.ts" */
/**
 * @param {unknown} input
 * @returns {input is Record<string, unknown>}
 */
function record(input) {
  return input !== null && typeof input === 'object' && !Array.isArray(input);
}
/**
 * @param {unknown} input
 */
function nullableString(input) {
  return input === null || typeof input === 'string';
}
/**
 * @param {unknown} input
 */
function isPullRequest(input) {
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
/**
 * @param {unknown} input
 * @returns {input is Run}
 */
export function isRun(input) {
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
/**
 * @param {unknown} input
 */
function isStep(input) {
  return (
    record(input) &&
    typeof input.name === 'string' &&
    nullableString(input.conclusion) &&
    nullableString(input.completed_at)
  );
}
/**
 * @param {unknown} input
 * @returns {input is Job}
 */
export function isJob(input) {
  return (
    record(input) &&
    typeof input.name === 'string' &&
    typeof input.status === 'string' &&
    nullableString(input.conclusion) &&
    (input.steps === undefined || (Array.isArray(input.steps) && input.steps.every(isStep)))
  );
}
/**
 * @param {unknown} input
 * @returns {input is Record<string, unknown> & { total_count: number }}
 */
export function isPage(input) {
  return record(input) && typeof input.total_count === 'number';
}
