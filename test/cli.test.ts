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

/** Runs `init` with `fs.linkSync` replaced by `code`, optionally creating the target first. */
function runInitWithLinkError(cwd: string, code: string, createTarget = false) {
  const hook = path.join(cwd, `link-${code}.mjs`);
  const create = createTarget ? '  fs.writeFileSync(to, "created concurrently\\n");\n' : "";
  fs.writeFileSync(
    hook,
    `import fs from "node:fs";
fs.linkSync = (_from, to) => {
${create}  const error = new Error("simulated ${code}");
  error.code = "${code}";
  throw error;
};
`,
  );
  const result = spawnSync(process.execPath, ["--import", hook, CLI, "init"], {
    cwd,
    encoding: "utf8",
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

test("CMD-003.04 unknown prefix on the command line", () => {
  const dir = project({ "openspec/spec-ids.yaml": PRS_ONLY });
  const ledgerPath = path.join(dir, "openspec/spec-ids.yaml");
  const before = fs.readFileSync(ledgerPath, "utf8");
  const result = run(dir, ["new", "XYZ"]);
  assert.equal(result.code, 1);
  assert.equal(result.stdout, "");
  assert.equal(
    result.stderr,
    "prefix XYZ is not in openspec/spec-ids.yaml. " +
      "Run spec-ids prefix add XYZ --capability <name> first.\n",
  );
  assert.equal(fs.readFileSync(ledgerPath, "utf8"), before);
  assert.deepEqual(fs.readdirSync(path.join(dir, "openspec")), ["spec-ids.yaml"]);
});

test("CMD-004.05 unknown requirement on the command line", () => {
  const dir = project({
    "openspec/spec-ids.yaml": PRS_ONLY,
    "openspec/specs/parsing/spec.md": "### Requirement: PRS-001 Existing\n",
  });
  const files = [
    path.join(dir, "openspec/spec-ids.yaml"),
    path.join(dir, "openspec/specs/parsing/spec.md"),
  ];
  const before = files.map((file) => fs.readFileSync(file, "utf8"));
  const result = run(dir, ["new", "PRS-099"]);
  assert.equal(result.code, 1);
  assert.equal(result.stdout, "");
  assert.equal(
    result.stderr,
    "requirement PRS-099 is not in the main specs or in an open change spec. " +
      "Add its heading to a spec below openspec/changes/<change>/specs/ and run the " +
      "command again.\n",
  );
  assert.deepEqual(
    files.map((file) => fs.readFileSync(file, "utf8")),
    before,
  );
  assert.deepEqual(fs.readdirSync(path.join(dir, "openspec"), { recursive: true }).sort(), [
    "spec-ids.yaml",
    "specs",
    "specs/parsing",
    "specs/parsing/spec.md",
  ]);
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
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")) as { version: string };
  assert.equal(result.stdout, `${pkg.version}\n`);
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

test("CMD-011.01 Help after new", () => {
  const dir = project(passing);
  const result = run(dir, ["new", "--help"]);
  assert.equal(result.code, 0, result.stderr);
  assert.equal(result.stdout, run(dir, ["--help"]).stdout);
  assert.equal(result.stderr, "");
});

test("CMD-011.02 Help after other arguments", () => {
  const dir = project(passing);
  const ledger = fs.readFileSync(path.join(dir, "openspec/spec-ids.yaml"), "utf8");
  const result = run(dir, ["retire", "WID-001", "--help"]);
  assert.equal(result.code, 0, result.stderr);
  assert.equal(result.stdout, run(dir, ["--help"]).stdout);
  assert.equal(result.stderr, "");
  assert.equal(fs.readFileSync(path.join(dir, "openspec/spec-ids.yaml"), "utf8"), ledger);
});

test("CMD-011.03 Help without a ledger", () => {
  const dir = project({});
  const result = run(dir, ["show", "--help"]);
  assert.equal(result.code, 0, result.stderr);
  assert.equal(result.stdout, run(dir, ["--help"]).stdout);
  assert.equal(result.stderr, "");
});

test("CMD-011.04 Help after prefix", () => {
  const dir = project(passing);
  const result = run(dir, ["prefix", "--help"]);
  assert.equal(result.code, 0, result.stderr);
  assert.equal(result.stdout, run(dir, ["--help"]).stdout);
  assert.equal(result.stderr, "");
});

test("CMD-011.05 Help after a double dash", () => {
  const dir = project(passing);
  const result = run(dir, ["new", "--", "--help"]);
  assert.equal(result.code, 2);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /Usage: spec-ids <command> \[options\]/);
});

test("CMD-011.06 Help after an unknown command", () => {
  const dir = project(passing);
  const result = run(dir, ["list", "--help"]);
  assert.equal(result.code, 2);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /Usage: spec-ids <command> \[options\]/);
});

test("CMD-011 help after each command", () => {
  const dir = project(passing);
  const expected = run(dir, ["--help"]).stdout;
  const ledgerPath = path.join(dir, "openspec/spec-ids.yaml");
  const ledger = fs.readFileSync(ledgerPath, "utf8");
  const cases = [
    ["check", "--help"],
    ["check", "--bogus", "--help"],
    ["init", "--help"],
    ["new", "--help"],
    ["new", "PRS", "--help"],
    ["prefix", "--help"],
    ["prefix", "add", "--help"],
    ["prefix", "add", "RWD", "--capability", "widget-rules", "--help"],
    ["retire", "--help"],
    ["show", "--help"],
    ["sync", "--help"],
  ];
  for (const args of cases) {
    const label = args.join(" ");
    const result = run(dir, args);
    assert.equal(result.code, 0, `${label}: ${result.stderr}`);
    assert.equal(result.stdout, expected, label);
    assert.equal(result.stderr, "", label);
    assert.equal(fs.readFileSync(ledgerPath, "utf8"), ledger, label);
  }
});

test("CMD-011 help before a double dash", () => {
  const dir = project(passing);
  const result = run(dir, ["new", "--help", "--", "extra"]);
  assert.equal(result.code, 0, result.stderr);
  assert.equal(result.stdout, run(dir, ["--help"]).stdout);
  assert.equal(result.stderr, "");
});

test("CMD-011 help matches only the exact argument", () => {
  const dir = project(passing);
  const cases = [
    ["new", "--help=x"],
    ["new", "--reason=--help"],
  ];
  for (const args of cases) {
    const label = args.join(" ");
    const result = run(dir, args);
    assert.equal(result.code, 2, `${label}: ${result.stderr}`);
    assert.equal(result.stdout, "", label);
    assert.match(result.stderr, /Unknown option/, label);
    assert.match(result.stderr, /Usage: spec-ids <command> \[options\]/, label);
  }
});

test("prefix add writes the ledger atomically", () => {
  const dir = project({ "openspec/spec-ids.yaml": LEDGER });
  const result = run(dir, ["prefix", "add", "RWD", "--capability", "widget-rules"]);
  assert.equal(result.code, 0, result.stderr);
  assert.equal(result.stdout, "Added prefix RWD for capability widget-rules.\n");
  const text = fs.readFileSync(path.join(dir, "openspec/spec-ids.yaml"), "utf8");
  assert.match(text, /RWD:\n {4}capability: widget-rules\n {4}next: 1/);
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
    /- id: WID-002\.03\n {4}reason: Merged/,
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

test("CMD-002 usage errors reject missing and malformed arguments", () => {
  const cases: Array<[string, string[]]> = [
    ["missing command", []],
    ["missing new argument", ["new"]],
    ["missing show argument", ["show"]],
    ["missing prefix argument", ["prefix", "add"]],
    ["missing capability", ["prefix", "add", "RWD"]],
    ["missing reason", ["retire", "WID-001"]],
    ["unknown option", ["check", "--bogus"]],
    ["empty base", ["check", "--base", ""]],
    ["malformed prefix", ["prefix", "add", "wid", "--capability", "widget-rules"]],
    ["bracketed identifier", ["show", "[WID-002]"]],
    ["scenario for new requirement", ["new", "WID-002.01"]],
    ["dot capability", ["prefix", "add", "RWD", "--capability", "."]],
    ["slash capability", ["prefix", "add", "RWD", "--capability", "a/b"]],
    [
      "capability line break",
      ["prefix", "add", "RWD", "--capability", "bad\ncapability"],
    ],
    ["blank reason", ["retire", "WID-001", "--reason", "   "]],
    ["carriage-return reason", ["retire", "WID-001", "--reason", "a\rb"]],
    [
      "bracketed replacement",
      ["retire", "WID-001", "--reason", "x", "--replaced-by", "[RWD-002]"],
    ],
  ];
  for (const [name, args] of cases) {
    const dir = project(passing);
    const before = fs.readFileSync(path.join(dir, "openspec/spec-ids.yaml"), "utf8");
    const result = run(dir, args);
    assert.equal(result.code, 2, `${name}: ${result.stderr}`);
    assert.match(result.stderr, /Usage: spec-ids /, name);
    assert.equal(result.stdout, "", name);
    assert.equal(
      fs.readFileSync(path.join(dir, "openspec/spec-ids.yaml"), "utf8"),
      before,
      name,
    );
  }
});

test("LDG-004.04 flow-collection refusal writes nothing", () => {
  const flowRetired =
    "prefixes:\n  WID:\n    capability: widget-parsing\n    next: 2\n" +
    "retired: [ { id: WID-001, reason: gone } ]\n";
  const retiredDir = project({ "openspec/spec-ids.yaml": flowRetired });
  const retired = run(retiredDir, ["retire", "WID-002.03", "--reason", "x"]);
  assert.equal(retired.code, 1);
  assert.equal(
    retired.stderr,
    "openspec/spec-ids.yaml: retired is a flow collection with entries; edit it by hand.\n",
  );
  assert.equal(retired.stdout, "");
  assert.equal(fs.readFileSync(path.join(retiredDir, "openspec/spec-ids.yaml"), "utf8"), flowRetired);
  assert.deepEqual(
    fs.readdirSync(path.join(retiredDir, "openspec")).filter((name) => name.includes(".tmp-")),
    [],
  );

  const flowPrefixes =
    "prefixes: { WID: { capability: widget-parsing, next: 2 } }\nretired: []\n";
  const prefixDir = project({ "openspec/spec-ids.yaml": flowPrefixes });
  const prefix = run(prefixDir, ["prefix", "add", "RWD", "--capability", "widget-rules"]);
  assert.equal(prefix.code, 1);
  assert.equal(
    prefix.stderr,
    "openspec/spec-ids.yaml: prefixes is a flow collection with entries; edit it by hand.\n",
  );
  assert.equal(prefix.stdout, "");
  assert.equal(fs.readFileSync(path.join(prefixDir, "openspec/spec-ids.yaml"), "utf8"), flowPrefixes);
  assert.deepEqual(
    fs.readdirSync(path.join(prefixDir, "openspec")).filter((name) => name.includes(".tmp-")),
    [],
  );
});

test("readBase reads committed specs below the git root", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "spec-ids-base-"));
  const dir = path.join(root, "nested", "project");
  fs.mkdirSync(dir, { recursive: true });
  const git = (...args: string[]) => {
    const result = spawnSync("git", args, { cwd: root, encoding: "utf8" });
    assert.equal(result.status, 0, `git ${args.join(" ")}: ${result.stderr}`);
    return result;
  };
  git("init", "-q");
  git("config", "user.email", "test@example.com");
  git("config", "user.name", "Test");
  git("config", "commit.gpgsign", "false");
  const ledger = "prefixes:\n  PRS:\n    capability: parsing\n    next: 2\nretired: []\n";
  const baseSpec =
    "### Requirement: PRS-001 Parse a document\n\n" +
    "#### Scenario: PRS-001.01 Works\n\n" +
    "#### Scenario: PRS-001.02 Removed\n";
  fs.mkdirSync(path.join(dir, "openspec", "specs", "parsing"), { recursive: true });
  fs.writeFileSync(path.join(dir, "openspec", "spec-ids.yaml"), ledger);
  fs.writeFileSync(path.join(dir, "openspec", "specs", "parsing", "spec.md"), baseSpec);
  git("add", ".");
  git("commit", "-q", "-m", "base");

  fs.writeFileSync(
    path.join(dir, "openspec", "specs", "parsing", "spec.md"),
    "### Requirement: PRS-001 Parse a document\n\n#### Scenario: PRS-001.01 Works\n",
  );
  const result = run(dir, ["check", "--base", "HEAD"]);
  assert.equal(result.code, 1);
  assert.match(
    result.stderr,
    /\[vanished-scenario\] PRS-001\.02 is in the base specs and is neither live nor retired\./,
  );
  assert.equal(result.stdout, "1 spec identifier failure(s)\n");
});

test("CMD-009.01 sync refusal leaves the ledger unchanged", () => {
  const ledger = "prefixes:\n  WID:\n    capability: widget-parsing\n    next: 7\nretired: []\n";
  const dir = project({
    "openspec/spec-ids.yaml": ledger,
    "openspec/specs/widget-rules/spec.md": "### Requirement: RWD-001 Rule\n",
  });
  const result = run(dir, ["sync"]);
  assert.equal(result.code, 1);
  assert.equal(
    result.stderr,
    "[prefix] capability widget-rules has no prefix in openspec/spec-ids.yaml.\n",
  );
  assert.equal(result.stdout, "");
  assert.equal(fs.readFileSync(path.join(dir, "openspec/spec-ids.yaml"), "utf8"), ledger);
  assert.deepEqual(
    fs.readdirSync(path.join(dir, "openspec")).filter((name) => name.includes(".tmp-")),
    [],
  );
});

test("a project read error exits 1 without standard output", () => {
  const dir = project({});
  fs.writeFileSync(path.join(dir, "openspec"), "not a directory");
  const result = run(dir, ["check"]);
  assert.equal(result.code, 1);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /ENOTDIR|not a directory/i);
});

test("a ledger write failure keeps the old ledger", (t) => {
  if (process.getuid?.() === 0) {
    t.skip("root can write a read-only directory");
    return;
  }
  const dir = project({ "openspec/spec-ids.yaml": LEDGER });
  const openspec = path.join(dir, "openspec");
  fs.chmodSync(openspec, 0o500);
  try {
    const result = run(dir, ["prefix", "add", "RWD", "--capability", "widget-rules"]);
    assert.equal(result.code, 1);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /EACCES|permission denied/i);
    assert.equal(fs.readFileSync(path.join(dir, "openspec/spec-ids.yaml"), "utf8"), LEDGER);
    assert.deepEqual(
      fs.readdirSync(openspec).filter((name) => name.includes(".tmp-")),
      [],
    );
  } finally {
    fs.chmodSync(openspec, 0o700);
  }
});

test("CMD-010.01 project without a ledger", () => {
  const dir = project({});
  fs.mkdirSync(path.join(dir, "openspec"));
  const result = run(dir, ["init"]);
  assert.equal(result.code, 0, result.stderr);
  assert.equal(result.stdout, "Created openspec/spec-ids.yaml.\n");
  assert.equal(result.stderr, "");
  assert.equal(
    fs.readFileSync(path.join(dir, "openspec/spec-ids.yaml"), "utf8"),
    "prefixes: {}\nretired: []\n",
  );
});

test("CMD-010.02 check after init", () => {
  const dir = project({});
  const created = run(dir, ["init"]);
  assert.equal(created.code, 0, created.stderr);
  const result = run(dir, ["check"]);
  assert.equal(result.code, 0, result.stderr);
  assert.equal(result.stdout, "spec identifiers: ok\n");
});

test("CMD-010.03 project without an openspec directory", () => {
  const dir = project({});
  const result = run(dir, ["init"]);
  assert.equal(result.code, 0, result.stderr);
  assert.equal(fs.existsSync(path.join(dir, "openspec/spec-ids.yaml")), true);
  assert.deepEqual(fs.readdirSync(path.join(dir, "openspec")), ["spec-ids.yaml"]);
});

test("CMD-010.04 existing ledger", () => {
  const dir = project({ "openspec/spec-ids.yaml": LEDGER });
  const result = run(dir, ["init"]);
  assert.equal(result.code, 1);
  assert.equal(result.stdout, "");
  assert.equal(result.stderr, "openspec/spec-ids.yaml already exists.\n");
  assert.equal(fs.readFileSync(path.join(dir, "openspec/spec-ids.yaml"), "utf8"), LEDGER);
});

test("CMD-010.05 existing ledger with a failure", () => {
  const broken = "prefixes: [\n";
  const dir = project({ "openspec/spec-ids.yaml": broken });
  const result = run(dir, ["init"]);
  assert.equal(result.code, 1);
  assert.equal(result.stdout, "");
  assert.equal(result.stderr, "openspec/spec-ids.yaml already exists.\n");
  assert.equal(fs.readFileSync(path.join(dir, "openspec/spec-ids.yaml"), "utf8"), broken);
});

test("spec-ids init extra gives status 2", () => {
  const dir = project({});
  const result = run(dir, ["init", "extra"]);
  assert.equal(result.code, 2);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /expected spec-ids init/);
  assert.equal(fs.existsSync(path.join(dir, "openspec/spec-ids.yaml")), false);
});

test("an init write failure creates no ledger", (t) => {
  if (process.getuid?.() === 0) {
    t.skip("root can write a read-only directory");
    return;
  }
  const dir = project({});
  fs.chmodSync(dir, 0o500);
  try {
    const result = run(dir, ["init"]);
    assert.equal(result.code, 1);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /EACCES|permission denied/i);
    assert.equal(fs.existsSync(path.join(dir, "openspec")), false);
  } finally {
    fs.chmodSync(dir, 0o700);
  }
});

test("init refuses a dangling symlink at the ledger path", () => {
  const dir = project({});
  fs.mkdirSync(path.join(dir, "openspec"));
  const ledgerPath = path.join(dir, "openspec/spec-ids.yaml");
  fs.symlinkSync("missing.yaml", ledgerPath);
  const result = run(dir, ["init"]);
  assert.equal(result.code, 1);
  assert.equal(result.stdout, "");
  assert.equal(result.stderr, "openspec/spec-ids.yaml already exists.\n");
  assert.equal(fs.lstatSync(ledgerPath).isSymbolicLink(), true);
  assert.deepEqual(
    fs.readdirSync(path.join(dir, "openspec")).filter((name) => name.includes(".tmp-")),
    [],
  );
});

test("spec-ids init --bogus gives status 2", () => {
  const dir = project({});
  const result = run(dir, ["init", "--bogus"]);
  assert.equal(result.code, 2);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /Unknown option/);
  assert.equal(fs.existsSync(path.join(dir, "openspec")), false);
});

test("check without a ledger stays a failure", () => {
  const dir = project({});
  const result = run(dir, ["check"]);
  assert.equal(result.code, 1);
  assert.match(result.stderr, /^\[ledger\] openspec\/spec-ids\.yaml does not exist\./);
  assert.equal(fs.existsSync(path.join(dir, "openspec/spec-ids.yaml")), false);
});

test("prefix add without a ledger stays a failure", () => {
  const dir = project({});
  const result = run(dir, ["prefix", "add", "RWD", "--capability", "widget-rules"]);
  assert.equal(result.code, 1);
  assert.equal(result.stdout, "");
  assert.equal(result.stderr, "[ledger] openspec/spec-ids.yaml does not exist.\n");
  assert.equal(fs.existsSync(path.join(dir, "openspec/spec-ids.yaml")), false);
});

test("an init temporary write failure creates no ledger", (t) => {
  if (process.getuid?.() === 0) {
    t.skip("root can write a read-only directory");
    return;
  }
  const dir = project({});
  const openspec = path.join(dir, "openspec");
  fs.mkdirSync(openspec);
  fs.chmodSync(openspec, 0o500);
  try {
    const result = run(dir, ["init"]);
    assert.equal(result.code, 1);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /EACCES|permission denied/i);
    assert.deepEqual(fs.readdirSync(openspec), []);
  } finally {
    fs.chmodSync(openspec, 0o700);
  }
});

for (const code of ["EPERM", "ENOSYS", "ENOTSUP", "EOPNOTSUPP"]) {
  test(`init falls back when hard links fail with ${code}`, () => {
    const dir = project({});
    const result = runInitWithLinkError(dir, code);
    assert.equal(result.code, 0, result.stderr);
    assert.equal(result.stdout, "Created openspec/spec-ids.yaml.\n");
    assert.equal(result.stderr, "");
    assert.equal(
      fs.readFileSync(path.join(dir, "openspec/spec-ids.yaml"), "utf8"),
      "prefixes: {}\nretired: []\n",
    );
    assert.deepEqual(fs.readdirSync(path.join(dir, "openspec")), ["spec-ids.yaml"]);
  });
}

test("init fallback refuses a ledger created after the read", () => {
  const dir = project({});
  fs.mkdirSync(path.join(dir, "openspec"));
  const result = runInitWithLinkError(dir, "ENOSYS", true);
  assert.equal(result.code, 1);
  assert.equal(result.stdout, "");
  assert.equal(result.stderr, "openspec/spec-ids.yaml already exists.\n");
  assert.equal(
    fs.readFileSync(path.join(dir, "openspec/spec-ids.yaml"), "utf8"),
    "created concurrently\n",
  );
  assert.deepEqual(fs.readdirSync(path.join(dir, "openspec")), ["spec-ids.yaml"]);
});

test("init reports a hard-link failure and removes the temporary", () => {
  const dir = project({});
  fs.mkdirSync(path.join(dir, "openspec"));
  const result = runInitWithLinkError(dir, "EIO");
  assert.equal(result.code, 1);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /simulated EIO/);
  assert.deepEqual(fs.readdirSync(path.join(dir, "openspec")), []);
});
