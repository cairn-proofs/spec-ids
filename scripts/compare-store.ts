/**
 * Compares the rule output of this tool with the checker of `oscal-bindings-specs`.
 *
 * Usage: node scripts/compare-store.ts <store-checkout> <commit>
 *
 * The script clones the checkout to a temporary folder, checks out the commit, runs
 * `npm ci`, and runs both checkers on a clean tree and on one change for each rule of the
 * issue's rule table. It keeps the standard error lines whose rule is in that table and
 * requires the two lists to be equal. The script is a one-time check, not a part of
 * `npm test`, because `npm ci` needs the network.
 */
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const RULES = new Set([
  "duplicate-id",
  "prefix",
  "next",
  "missing-id",
  "vanished-scenario",
  "retired-reuse",
  "replaced-by",
  "citation",
  "forward-citation",
  "link",
]);

const BMB = "openspec/specs/backmatter-builders/spec.md";
const CASE_DOC = "docs/compare-store-case.md";
const CASE_SPEC = "openspec/specs/compare-store-case/spec.md";

/** One mutation of the clean tree and the rule that it must make fail in both checkers. */
interface Case {
  name: string;
  rule: string | null;
  mutate: (root: string) => void;
}

/** Reads a file of the temporary checkout. */
const read = (root: string, file: string): string => fs.readFileSync(path.join(root, file), "utf8");

/** Writes a file of the temporary checkout, creating its directory. */
const write = (root: string, file: string, text: string): void => {
  const target = path.join(root, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, text);
};

/** Replaces the first occurrence, and fails the case when the text is absent. */
function replace(root: string, file: string, from: string, to: string): void {
  const text = read(root, file);
  if (!text.includes(from)) throw new Error(`${file} has no ${JSON.stringify(from)}`);
  write(root, file, text.replace(from, to));
}

/** Appends to a file of the temporary checkout. */
function append(root: string, file: string, suffix: string): void {
  write(root, file, read(root, file) + suffix);
}

/** The clean tree and the one mutation for each rule of the issue's table. */
const cases: Case[] = [
  { name: "clean tree", rule: null, mutate: () => {} },
  {
    name: "duplicate-id",
    rule: "duplicate-id",
    mutate: (root) => append(root, BMB, "### Requirement: BMB-001 Duplicate\n"),
  },
  {
    name: "prefix",
    rule: "prefix",
    mutate: (root) =>
      write(
        root,
        CASE_SPEC,
        "### Requirement: NEW-001 New capability\n\n#### Scenario: NEW-001.01 Example\n",
      ),
  },
  {
    name: "next",
    rule: "next",
    mutate: (root) =>
      append(
        root,
        BMB,
        "### Requirement: BMB-006 Too far\n\n#### Scenario: BMB-006.01 Example\n",
      ),
  },
  {
    name: "missing-id",
    rule: "missing-id",
    mutate: (root) =>
      replace(
        root,
        "openspec/spec-ids.yaml",
        "  BMB:\n    capability: backmatter-builders\n    next: 6",
        "  BMB:\n    capability: backmatter-builders\n    next: 8",
      ),
  },
  {
    name: "vanished-scenario",
    rule: "vanished-scenario",
    mutate: (root) => {
      const text = read(root, BMB);
      const line = text.split("\n").find((candidate) => candidate.startsWith("#### Scenario: BMB-001.01 "));
      if (!line) throw new Error("BMB-001.01 is missing");
      write(root, BMB, text.replace(`${line}\n`, ""));
    },
  },
  {
    name: "retired-reuse",
    rule: "retired-reuse",
    mutate: (root) =>
      append(root, "openspec/spec-ids.yaml", "  - id: BMB-005\n    reason: compare test\n"),
  },
  {
    name: "replaced-by",
    rule: "replaced-by",
    mutate: (root) =>
      append(
        root,
        "openspec/spec-ids.yaml",
        "  - id: BMB-999\n    reason: compare test\n    replaced_by: BMB-998\n",
      ),
  },
  {
    name: "citation",
    rule: "citation",
    mutate: (root) => write(root, CASE_DOC, "Follows [PRS-999].\n"),
  },
  {
    name: "forward-citation",
    rule: "forward-citation",
    mutate: (root) => {
      const text = read(root, BMB);
      const heading = text.split("\n").find((line) => line.startsWith("### Requirement: BMB-001 "));
      if (!heading) throw new Error("BMB-001 is missing");
      write(root, BMB, text.replace(`${heading}\n`, `${heading}\n\nSee [BMB-005].\n`));
    },
  },
  {
    name: "link",
    rule: "link",
    mutate: (root) =>
      write(
        root,
        CASE_DOC,
        "[Gone](../openspec/specs/backmatter-builders/spec.md#requirement-bmb-999-gone)\n",
      ),
  },
];

/** Runs a command and returns its standard error lines. */
function stderrOf(command: string, args: string[], cwd: string): string[] {
  const result = spawnSync(command, args, { cwd, encoding: "utf8" });
  return result.stderr.split("\n").filter(Boolean);
}

/** Keeps the lines of the rules of the issue's table, in order. */
const ruleLines = (lines: string[]): string[] =>
  lines.filter((line) => {
    const match = /^\[([a-z-]+)\]/.exec(line);
    return match !== null && RULES.has(match[1]);
  });

/** Restores the files that the cases change or create. */
function restore(root: string): void {
  execFileSync("git", ["checkout", "-q", "--", "."], { cwd: root });
  fs.rmSync(path.join(root, CASE_DOC), { force: true });
  fs.rmSync(path.join(root, CASE_SPEC), { force: true });
  fs.rmSync(path.join(root, path.dirname(CASE_SPEC)), { recursive: true, force: true });
}

const [checkout, commit] = process.argv.slice(2);
if (!checkout || !commit) {
  console.error("usage: node scripts/compare-store.ts <store-checkout> <commit>");
  process.exit(2);
}
const root = fs.mkdtempSync(path.join(os.tmpdir(), "spec-ids-compare-"));
let failed = 0;
try {
  execFileSync("git", ["clone", "-q", checkout, root]);
  execFileSync("git", ["checkout", "-q", commit], { cwd: root });
  execFileSync("npm", ["ci"], { cwd: root, stdio: "inherit" });
  const cli = path.resolve(import.meta.dirname, "..", "dist", "cli", "main.js");
  for (const testCase of cases) {
    restore(root);
    testCase.mutate(root);
    const store = ruleLines(stderrOf("npx", ["--no-install", "tsx", "scripts/check-spec-ids.ts"], root));
    const tool = ruleLines(stderrOf(process.execPath, [cli, "check"], root));
    const equal = store.length === tool.length && store.every((line, index) => line === tool[index]);
    const present =
      testCase.rule === null
        ? store.length === 0 && tool.length === 0
        : store.some((line) => line.startsWith(`[${testCase.rule}]`)) &&
          tool.some((line) => line.startsWith(`[${testCase.rule}]`));
    const ok = equal && present;
    if (!ok) failed++;
    console.log(`${ok ? "PASS" : "FAIL"}  ${testCase.name}`);
    if (!ok) {
      console.log(`  store (${store.length}): ${JSON.stringify(store)}`);
      console.log(`  tool  (${tool.length}): ${JSON.stringify(tool)}`);
    }
  }
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
console.log(failed ? `\n${failed} case(s) differ` : "\nall cases are equal");
process.exit(failed ? 1 : 0);
