// Copyright 2026 Always August, LLC.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

const ROOT = resolve(import.meta.dirname, "..", "..");
const CLI = join(ROOT, "src", "issue-link", "main.ts");

/** Run the process entry in an empty temporary folder. */
function run(args: string[]) {
  const cwd = mkdtempSync(join(tmpdir(), "oil-main-"));
  const result = spawnSync(process.execPath, [CLI, ...args], {
    cwd,
    encoding: "utf8",
  });
  return { code: result.status, stdout: result.stdout, stderr: result.stderr };
}

test("PKG-001.02 set without a change prints usage and exits 2", () => {
  const result = run(["set", "12"]);
  assert.equal(result.code, 2);
  assert.match(result.stderr, /^usage: openspec-issue-link/);
});

test("LNK-010.01 an unknown option gives an error line and exits 70", () => {
  const result = run(["get", "12", "--bogus", "--field-id", "1"]);
  assert.equal(result.code, 70);
  assert.match(result.stderr, /^error: /);
});

test("a malformed issue gives one error line and exits 2", () => {
  const result = run(["get", "abc", "--repo", "o/r", "--field-id", "1"]);
  assert.equal(result.code, 2);
  assert.match(result.stderr, /^error: invalid issue/);
  assert.equal(result.stderr.trim().split("\n").length, 1);
});
