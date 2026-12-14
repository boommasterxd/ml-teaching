import { type Browser, chromium } from '@playwright/test';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { parseArgs, promisify } from 'node:util';
import type { Result } from 'lighthouse/types/lh.js';
import config from '../csp.config.mjs';
import { execFile } from 'node:child_process';
import process from 'node:process';
import { resolve } from 'node:path';
import { resolveLighthouse } from './lighthouse-runtime.ts';
import { setTimeout as wait } from 'node:timers/promises';

const execute = promisify(execFile);
const origin = 'http://127.0.0.1:3100';
const reportDirectory = resolve('test-results/lighthouse');
const performanceThreshold = 0.95;
const profiles = ['mobile', 'desktop'] as const;
type Profile = (typeof profiles)[number];
type LighthouseRuntime = Awaited<ReturnType<typeof resolveLighthouse>>;

async function readActivePort(path: string, attempt = 0): Promise<string> {
  // The browser CDP session can open before Chromium publishes its TCP endpoint.
  if (attempt < 80) {
    try {
      const data = await readFile(path, 'utf8');
      if (data.trim()) {
        return data;
      }
    } catch (error) {
      if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) {
        throw error;
      }
    }
    await wait(25);
    return readActivePort(path, attempt + 1);
  }
  throw new Error('The owned Chromium did not publish its CDP port.');
}

/** Chromium records its ephemeral CDP port inside this task's own profile. */
async function debuggingPort(browser: Browser) {
  const session = await browser.newBrowserCDPSession();
  try {
    const command = await session.send('Browser.getBrowserCommandLine');
    const profile = command.arguments.find((argument) => argument.startsWith('--user-data-dir='));
    if (!profile) {
      throw new Error('The owned Chromium profile could not be identified.');
    }
    const activePort = await readActivePort(
      resolve(profile.slice('--user-data-dir='.length), 'DevToolsActivePort'),
    );
    const port = Number(activePort.split('\n')[0]);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error('The owned Chromium did not expose a valid CDP port.');
    }
    return port;
  } finally {
    await session.detach();
  }
}

function auditTarget(path: string): AuditRoute {
  const error = config.errorRoutes.includes(path);
  if (!error && !config.routes.includes(path)) {
    throw new Error('Select a path from the public CSP routes.');
  }
  return {
    url: new URL(path, origin),
    status: error ? Number(path.slice(1)) : 200,
    directory: path === '/' ? reportDirectory : resolve(reportDirectory, 'routes', path.slice(1)),
    categories: error ? ['performance'] : ['performance', 'accessibility', 'best-practices', 'seo'],
  };
}

/** Validate the actual status before letting Lighthouse audit an error document. */
async function verifyDocument(url: URL, status: number) {
  const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(10_000) });
  await response.body?.cancel();
  if (
    response.status !== status ||
    !response.headers.get('content-type')?.startsWith('text/html')
  ) {
    throw new Error(
      `Expected HTTP ${status} HTML at ${url.href}, received HTTP ${response.status}.`,
    );
  }
}

function isReport(input: unknown): input is Result {
  return (
    input !== null &&
    typeof input === 'object' &&
    'audits' in input &&
    'categories' in input &&
    'configSettings' in input &&
    'environment' in input &&
    'fetchTime' in input &&
    typeof input.fetchTime === 'string'
  );
}
function verifyReport(report: Result, url: URL, profile: Profile, version: string) {
  const label = `${url.pathname} ${profile}`;
  if (report.runtimeError) {
    throw new Error(`${label}: ${report.runtimeError.message}`);
  }
  if (
    report.gatherMode !== 'navigation' ||
    report.requestedUrl !== url.href ||
    report.mainDocumentUrl !== url.href ||
    report.finalDisplayedUrl !== url.href ||
    report.configSettings.formFactor !== profile ||
    report.configSettings.throttlingMethod !== 'simulate' ||
    report.lighthouseVersion !== version ||
    !Number.isFinite(Date.parse(report.fetchTime))
  ) {
    throw new Error(`${label}: Lighthouse returned unexpected navigation report metadata.`);
  }
}

function lcpPhases(report: Result) {
  const details = report.audits['lcp-breakdown-insight']?.details;
  const table =
    details?.type === 'list' ? details.items.find((item) => item.type === 'table') : undefined;
  return table?.items.flatMap(({ subpart, duration }) =>
    typeof subpart === 'string' && typeof duration === 'number' && Number.isFinite(duration)
      ? [{ phase: subpart, durationMs: duration }]
      : [],
  );
}

function longTasks(report: Result) {
  const details = report.audits['long-tasks']?.details;
  if (details?.type !== 'table') {
    return undefined;
  }
  return details.items.slice(0, 5).map(({ url, duration }) => ({
    source: typeof url === 'string' && url.startsWith(`${origin}/`) ? new URL(url).pathname : null,
    durationMs: duration,
  }));
}

function reportScores(report: Result, categories: string[], profile: Profile, reportPath: string) {
  const label = `${report.finalDisplayedUrl} ${profile} ${report.fetchTime}`;
  const scores = Object.fromEntries(
    categories.map((category) => [category, report.categories[category]?.score]),
  );
  console.log(label, {
    reportPath,
    scores,
    throttlingMethod: report.configSettings.throttlingMethod,
    throttling: report.configSettings.throttling,
    benchmarkIndex: report.environment.benchmarkIndex,
    lcpMs: report.audits['largest-contentful-paint']?.numericValue,
    totalBlockingTimeMs: report.audits['total-blocking-time']?.numericValue,
  });

  if (
    Object.values(scores).some(
      (score) => typeof score !== 'number' || !Number.isFinite(score) || score < 0 || score > 1,
    )
  ) {
    console.error(`${label}: Lighthouse did not return valid scores for all requested categories.`);
    return false;
  } else if (typeof scores.performance === 'number' && scores.performance <= performanceThreshold) {
    console.error(`${label}: Performance must exceed ${performanceThreshold * 100} points.`, {
      lcpPhases: lcpPhases(report),
      longTasks: longTasks(report),
    });
    return false;
  }
  return true;
}

interface AuditOptions {
  runtime: LighthouseRuntime;
  port: number;
}

interface AuditRoute {
  url: URL;
  status: number;
  directory: string;
  categories: string[];
}

async function reportFailure(reportPath: string, label: string, error: unknown) {
  console.error(`${label}: Lighthouse audit failed.`, error);
  try {
    await unlink(reportPath);
  } catch (cleanupError) {
    if (cleanupError instanceof Error && 'code' in cleanupError && cleanupError.code === 'ENOENT') {
      return;
    }
    console.error(`${label}: Could not remove report at ${reportPath}.`, cleanupError);
  }
}

async function auditProfile(
  { url, status, directory, categories }: AuditRoute,
  profile: Profile,
  { runtime, port }: AuditOptions,
) {
  const reportPath = resolve(directory, `${profile}.json`);
  try {
    const { stdout } = await execute(
      process.execPath,
      [
        runtime.cli,
        url.href,
        `--port=${port}`,
        '--output=json',
        '--output-path=stdout',
        '--no-enable-error-reporting',
        `--only-categories=${categories.join(',')}`,
        ...(profile === 'desktop' ? ['--preset=desktop'] : []),
        ...(status === 200 ? [] : ['--ignore-status-code']),
      ],
      { timeout: 120_000, maxBuffer: 24 * 1024 * 1024 },
    );
    const report: unknown = JSON.parse(stdout);
    if (!isReport(report)) {
      throw new Error('Invalid Lighthouse result');
    }
    verifyReport(report, url, profile, runtime.version);
    await writeFile(reportPath, stdout);
    return reportScores(report, categories, profile, reportPath);
  } catch (error) {
    await reportFailure(reportPath, `${url.pathname} ${profile}`, error);
    return false;
  }
}

async function auditRoute(route: AuditRoute, options: AuditOptions) {
  try {
    await verifyDocument(route.url, route.status);
    await mkdir(route.directory, { recursive: true });
  } catch (error) {
    await Promise.all(
      profiles.map((profile) =>
        reportFailure(
          resolve(route.directory, `${profile}.json`),
          `${route.url.pathname} ${profile}`,
          error,
        ),
      ),
    );
    return false;
  }

  const mobile = await auditProfile(route, 'mobile', options);
  const desktop = await auditProfile(route, 'desktop', options);
  return mobile && desktop;
}

async function main() {
  const { values } = parseArgs({
    options: {
      route: { type: 'string', default: '/' },
      locked: { type: 'boolean', default: false },
    },
  });
  const route = auditTarget(values.route);
  const runtime = await resolveLighthouse({ lockedFallback: values.locked });
  console.log('Lighthouse', runtime);
  const browser = await chromium.launch({
    headless: true,
    args: ['--enable-automation', '--remote-debugging-port=0'],
  });
  try {
    console.log('Chromium', browser.version());
    const port = await debuggingPort(browser);
    if (!(await auditRoute(route, { runtime, port }))) {
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
  }
}

if (import.meta.main) {
  await main();
}
