/**
 * Integration tests: run `node src/cli/main.ts` in temporary git repositories.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

const ROOT = path.resolve(import.meta.dirname, "..");
const CLI = path.join(ROOT, "src", "cli", "main.ts");

const LEDGER = `prefixes:
  PRS:
    capability: parsing
    next: 2
  WID:
    capability: widget-parsing
    next: 2
retired: []
`;

const PRS_ONLY = `prefixes:
  PRS:
    capability: parsing
    next: 1
retired: []
`;

/** Creates a temporary git repository with `files`, and returns its path. */
function project(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "spec-ids-cli-"));
  spawnSync("git", ["init", "-q", dir], { encoding: "utf8" });
  for (const [name, text] of Object.entries(files)) {
    const file = path.join(dir, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  }
  return dir;
}

/** Runs the CLI in `cwd` and returns its exit status, standard output and standard error. */
function run(cwd: string, args: string[], env: NodeJS.ProcessEnv = {}) {
  const result = spawnSync(process.execPath, [CLI, ...args], {
    cwd,
    encoding: "utf8",
    env: { ...process.env, ...env },
  });
  return { code: result.status, stdout: result.stdout, stderr: result.stderr };
}

const passing = {
  "openspec/spec-ids.yaml": LEDGER,
  "openspec/specs/parsing/spec.md":
    "### Requirement: PRS-001 Parse a document\n\n#### Scenario: PRS-001.01 Works\n",
  "openspec/specs/widget-parsing/spec.md":
    "### Requirement: WID-001 One widget\n\n#### Scenario: WID-001.01 Works\n",
};

test("CHK-002.01 check failure", () => {
  const dir = project({
    "openspec/spec-ids.yaml": PRS_ONLY,
    "openspec/specs/parsing/spec.md": "### Requirement: No id\n",
  });
  const result = run(dir, ["check"]);
  assert.equal(result.code, 1);
  assert.match(result.stderr, /^\[requirement-id\] openspec\/specs\/parsing\/spec\.md: /);
  assert.match(result.stdout, /^1 spec identifier failure\(s\)\n$/);
});

test("CHK-002.02 check pass", () => {
  const dir = project(passing);
  const result = run(dir, ["check"]);
  assert.equal(result.code, 0, result.stderr);
  assert.equal(result.stdout, "spec identifiers: ok\n");
});

test("CHK-008.04 repository without a commit", () => {
  const dir = project(passing);
  const result = run(dir, ["check"]);
  assert.equal(result.code, 0, result.stderr);
  assert.doesNotMatch(result.stderr, /vanished-scenario/);
});

test("CHK-008.05 unknown base ref", () => {
  const dir = project(passing);
  const result = run(dir, ["check", "--base", "does-not-exist"]);
  assert.equal(result.code, 1);
  assert.ok(
    result.stderr.includes("[vanished-scenario] cannot read the main specs at the base ref: "),
    result.stderr,
  );
});

test("CMD-001.01 command without a ledger", () => {
  const dir = project({});
  const result = run(dir, ["show", "PRS-001"]);
  assert.equal(result.code, 1);
  assert.equal(result.stderr, "[ledger] openspec/spec-ids.yaml does not exist.\n");
});

test("CMD-001.02 ledger with a failure stays unchanged", () => {
  const broken = "prefixes:\n  WID:\n    capability: widget-parsing\nretired: []\n";
  const dir = project({ "openspec/spec-ids.yaml": broken });
  const result = run(dir, ["prefix", "add", "OUT", "--capability", "widget-output"]);
  assert.equal(result.code, 1);
  assert.match(result.stderr, /^\[ledger\] /);
  assert.equal(fs.readFileSync(path.join(dir, "openspec/spec-ids.yaml"), "utf8"), broken);
});

test("CMD-002.01 unknown command", () => {
  const dir = project(passing);
  const result = run(dir, ["list"]);
  assert.equal(result.code, 2);
  assert.match(result.stderr, /unknown command: list/);
});

test("CMD-002.02 option value that starts with a dash runs no git command", () => {
  const dir = project(passing);
  const bin = path.join(dir, "bin");
  fs.mkdirSync(bin);
  const marker = path.join(dir, "git-ran");
  fs.writeFileSync(path.join(bin, "git"), `#!/bin/sh\ntouch "${marker}"\n`, { mode: 0o755 });
  const result = run(dir, ["check", "--base", "--output=x"], {
    PATH: `${bin}:${process.env.PATH}`,
  });
  assert.equal(result.code, 2);
  assert.equal(fs.existsSync(marker), false);
});

test("CMD-002.03 version", () => {
  const dir = project(passing);
  const result = run(dir, ["--version"]);
  assert.equal(result.code, 0);
  assert.equal(result.stdout, "0.1.0\n");
});

test("CMD-002.04 reason with a line break", () => {
  const dir = project({ "openspec/spec-ids.yaml": LEDGER });
  const result = run(dir, ["retire", "WID-002.03", "--reason", "a\nb"]);
  assert.equal(result.code, 2);
  assert.equal(fs.readFileSync(path.join(dir, "openspec/spec-ids.yaml"), "utf8"), LEDGER);
});

test("help", () => {
  const dir = project(passing);
  const result = run(dir, ["--help"]);
  assert.equal(result.code, 0);
  assert.match(result.stdout, /^Usage: spec-ids /);
});

test("prefix add writes the ledger atomically", () => {
  const dir = project({ "openspec/spec-ids.yaml": LEDGER });
  const result = run(dir, ["prefix", "add", "RWD", "--capability", "widget-rules"]);
  assert.equal(result.code, 0, result.stderr);
  assert.equal(result.stdout, "Added prefix RWD for capability widget-rules.\n");
  const text = fs.readFileSync(path.join(dir, "openspec/spec-ids.yaml"), "utf8");
  assert.match(text, /RWD:\n    capability: widget-rules\n    next: 1/);
  assert.deepEqual(
    fs.readdirSync(path.join(dir, "openspec")).filter((name) => name.includes(".tmp-")),
    [],
  );
});

test("retire writes a retired entry", () => {
  const dir = project({
    "openspec/spec-ids.yaml": LEDGER,
    "openspec/specs/widget-parsing/spec.md": "### Requirement: WID-002 Key\n",
  });
  const result = run(dir, ["retire", "WID-002.03", "--reason", "Merged"]);
  assert.equal(result.code, 0, result.stderr);
  assert.equal(result.stdout, "Retired WID-002.03.\n");
  assert.match(
    fs.readFileSync(path.join(dir, "openspec/spec-ids.yaml"), "utf8"),
    /- id: WID-002\.03\n    reason: Merged/,
  );
});

test("show writes the state and exits 0 for an unknown identifier", () => {
  const dir = project({ "openspec/spec-ids.yaml": LEDGER });
  const result = run(dir, ["show", "WID-099"]);
  assert.equal(result.code, 0);
  assert.equal(result.stdout, "WID-099 unknown\n");
});

test("sync writes next", () => {
  const body =
    "### Requirement: PRS-029 A\n\n### Requirement: PRS-030 B\n";
  const dir = project({
    "openspec/spec-ids.yaml": "prefixes:\n  PRS:\n    capability: parsing\n    next: 29\nretired: []\n",
    "openspec/specs/parsing/spec.md": body,
  });
  const result = run(dir, ["sync"]);
  assert.equal(result.code, 0, result.stderr);
  assert.equal(result.stdout, "PRS: next 29 -> 31\n");
  assert.match(
    fs.readFileSync(path.join(dir, "openspec/spec-ids.yaml"), "utf8"),
    /next: 31/,
  );
});
