import type { browserSpecs, ciPlanVersion, unitGroups } from './plan-ci.mjs';
export type BrowserGroup = keyof typeof browserSpecs;
export type TestGroup = (typeof unitGroups)[number] | BrowserGroup;
export interface CiRevisions {
  base: string;
  head: string;
  merge: string;
}
export interface Work {
  reason: 'docs' | 'no-impact' | 'affected' | 'full' | 'verified-revision';
  tests: TestGroup[];
}
export type CiPlan = CiRevisions & Work & { version: typeof ciPlanVersion };
export type Workflow = 'ci' | 'gitleaks';
export type ReadEvidence = (path: string) => Promise<unknown>;
export type Proof = 'verified' | 'reused' | 'unverified';
export interface EvidenceRequest {
  workflow: Workflow;
  repository: string;
  pullRequest: number;
  revisions: CiRevisions;
  runId: number;
  runNumber: number;
}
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
