"use strict";

const { execFileSync } = require("node:child_process");
const { identifier, object } = require("./planner.cjs");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const workflowRunFilters = [
  "actor",
  "branch",
  "check_suite_id",
  "created",
  "event",
  "head_sha",
  "status",
];
const cliFailures = new Map([
  ["ENOENT", "CLI unavailable"],
  ["ETIMEDOUT", "timeout"],
  ["ENOBUFS", "output limit exceeded"],
]);
const inventoryCategories = new Map([
  ["actions_caches", "caches"],
  ["workflow_runs", "workflow runs"],
  ["jobs", "workflow jobs"],
  ["artifacts", "artifacts"],
]);
const inventoryRetryDelaysMs = [250, 1000];
class InventoryCountDrift extends Error {}

/** @typedef {"read metadata" | "list inventory" | "delete cache" | "download producer receipts"} Operation */
/** @typedef {(operation: Operation, args: string[]) => string} Invoke */

/** @param {string[]} args @returns {string} */
function runGh(args) {
  return execFileSync("gh", args, {
    encoding: "utf8",
    timeout: 30000,
    maxBuffer: 16 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
  });
}

/** @param {number} milliseconds */
function waitForInventoryRetry(milliseconds) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, milliseconds);
}

/** @param {string} output @param {Operation} operation @returns {unknown} */
function parseJson(output, operation) {
  try {
    return JSON.parse(output);
  } catch {
    throw new Error(`GitHub ${operation} failed (invalid JSON)`);
  }
}

/** @param {string} endpoint */
function hasWorkflowRunFilters(endpoint) {
  const separator = endpoint.indexOf("?");
  if (separator === -1) {
    return false;
  }
  const query = new URLSearchParams(endpoint.slice(separator + 1));
  return workflowRunFilters.some((filter) => query.has(filter));
}

/** @param {unknown} total @param {string} field @param {string} endpoint */
function inventoryTotal(total, field, endpoint) {
  const count = Number(total);
  if (!Number.isSafeInteger(total) || count < 0) {
    throw new Error("GitHub list inventory failed (invalid total count)");
  }
  // Filtered workflow-run searches can report only the first 1,000 matches.
  if (field === "workflow_runs" && count >= 1000 && hasWorkflowRunFilters(endpoint)) {
    throw new Error("GitHub list inventory failed (workflow run search limit reached)");
  }
  return count;
}

/** @param {unknown} pages @param {string} field @param {string} endpoint */
function completeInventory(pages, field, endpoint) {
  if (!Array.isArray(pages) || pages.length === 0 || pages.length > 50) {
    throw new Error("GitHub list inventory failed (invalid page count)");
  }
  const total = inventoryTotal(object(pages[0]).total_count, field, endpoint);
  const ids = new Set();
  let countChanged = false;
  const rows = pages.flatMap((raw) => {
    const page = object(raw);
    const items = page[field];
    if (!Array.isArray(items)) {
      throw new Error("GitHub list inventory failed (invalid page)");
    }
    if (inventoryTotal(page.total_count, field, endpoint) !== total) {
      countChanged = true;
    }
    for (const item of items) {
      const id = identifier(object(item).id);
      if (ids.has(id)) {
        throw new Error("GitHub list inventory failed (duplicate ID)");
      }
      ids.add(id);
    }
    return items;
  });
  if (countChanged || rows.length !== total) {
    const category = inventoryCategories.get(field) ?? "other";
    throw new InventoryCountDrift(
      `GitHub list inventory failed (incomplete row count: ${category})`,
    );
  }
  return rows;
}

/**
 * @param {string} repository
 * @param {(args: string[]) => string} [runCommand]
 * @param {(milliseconds: number) => void} [wait]
 * @returns {import('./types').Api}
 */
function createGhApi(repository, runCommand = runGh, wait = waitForInventoryRetry) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repository)) {
    throw new Error("Invalid repository");
  }
  const base = `repos/${repository}/`;
  /** @type {Invoke} */
  const invoke = (operation, args) => {
    try {
      return runCommand(args);
    } catch (error) {
      const code =
        error && typeof error === "object" && "code" in error && typeof error.code === "string"
          ? error.code
          : undefined;
      const reason = cliFailures.get(code ?? "") ?? "command failed";
      throw new Error(`GitHub ${operation} failed (${reason})`, { cause: error });
    }
  };
  /** @param {Operation} operation @param {string} endpoint @param {string[]} flags */
  const request = (operation, endpoint, flags) => {
    if (
      (endpoint !== base.slice(0, -1) && !endpoint.startsWith(base)) ||
      /[\r\n\0]/.test(endpoint)
    ) {
      throw new Error(`GitHub ${operation} failed (request outside target repository)`);
    }
    return invoke(operation, ["api", "-H", "X-GitHub-Api-Version: 2026-03-10", ...flags, endpoint]);
  };
  /** @type {import('./types').Api} */
  const api = {
    read: (endpoint) =>
      parseJson(request("read metadata", endpoint, ["--method", "GET"]), "read metadata"),
    list: (endpoint, field) => {
      const readPages = () => {
        const output = request("list inventory", endpoint, [
          "--method",
          "GET",
          "--paginate",
          "--slurp",
        ]);
        return completeInventory(parseJson(output, "list inventory"), field, endpoint);
      };
      for (const milliseconds of inventoryRetryDelaysMs) {
        try {
          return readPages();
        } catch (error) {
          if (!(error instanceof InventoryCountDrift)) {
            throw error;
          }
          wait(milliseconds);
        }
      }
      return readPages();
    },
    remove: (id) => {
      request("delete cache", `${base}actions/caches/${identifier(id)}`, ["--method", "DELETE"]);
    },
    readReceipts: (origin) => downloadReceipts(api, repository, origin, invoke),
  };
  return api;
}

/** @template T @param {() => T} action @param {string} reason @returns {T} */
function receiptStorage(action, reason) {
  try {
    return action();
  } catch {
    throw new Error(`GitHub download producer receipts failed (${reason})`);
  }
}

/** @param {Record<string, unknown>} artifact @param {import('./types').ReceiptOrigin} origin */
function matchesReceiptOrigin(artifact, origin) {
  const run = object(artifact.workflow_run);
  return (
    run.id === origin.runId &&
    run.head_sha === origin.head &&
    run.head_branch === origin.branch &&
    run.repository_id === origin.repositoryId &&
    run.head_repository_id === origin.repositoryId
  );
}

/** @param {import('./types').Api} api @param {string} repository @param {import('./types').ReceiptOrigin} origin @param {Invoke} invoke */
function downloadReceipts(api, repository, origin, invoke) {
  const { runId, attempt } = origin;
  const name = `cache-lifecycle-receipts-${identifier(attempt)}`;
  const artifacts = api
    .list(
      `repos/${repository}/actions/runs/${identifier(runId)}/artifacts?per_page=100`,
      "artifacts",
    )
    .map(object)
    .filter((item) => item.name === name);
  if (!artifacts.length) {
    return [];
  }
  if (
    artifacts.length !== 1 ||
    typeof artifacts[0].expired !== "boolean" ||
    !Number.isSafeInteger(artifacts[0].size_in_bytes) ||
    Number(artifacts[0].size_in_bytes) <= 0 ||
    Number(artifacts[0].size_in_bytes) > 131072
  ) {
    throw new Error("Invalid or ambiguous producer receipt artifact");
  }
  if (artifacts[0].expired) {
    return [];
  }
  if (!matchesReceiptOrigin(artifacts[0], origin)) {
    throw new Error("Untrusted producer receipt artifact origin");
  }
  const directory = receiptStorage(
    () => fs.mkdtempSync(path.join(os.tmpdir(), "cache-lifecycle-receipts-")),
    "temporary directory unavailable",
  );
  try {
    invoke("download producer receipts", [
      "run",
      "download",
      String(runId),
      "--name",
      name,
      "--dir",
      directory,
      "--repo",
      repository,
    ]);
    const file = path.join(directory, "replacements.json");
    const readReceiptInfo = () => ({
      entries: fs.readdirSync(directory),
      info: fs.lstatSync(file),
    });
    const { entries, info } = receiptStorage(readReceiptInfo, "receipt file unavailable");
    if (entries.length !== 1 || !info.isFile() || info.size > 65536) {
      throw new Error("Invalid or oversized producer receipt file");
    }
    const output = receiptStorage(() => fs.readFileSync(file, "utf8"), "receipt file unreadable");
    const value = parseJson(output, "download producer receipts");
    if (!Array.isArray(value) || value.length > 20) {
      throw new Error("Invalid producer receipts");
    }
    return value;
  } finally {
    receiptStorage(
      () => fs.rmSync(directory, { recursive: true, force: true }),
      "temporary directory cleanup failed",
    );
  }
}

module.exports = { createGhApi };
