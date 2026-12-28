/**
 * Tests for the package metadata and the module boundaries of the library and the CLI.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

import * as library from "../src/index.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
const SRC = path.join(ROOT, "src");
const CLI = path.join(SRC, "cli", "main.ts");
const LOADER = path.join(ROOT, "test", "fixtures", "module-log-loader.mjs");

/** Returns every TypeScript file below `dir`. */
function sources(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sources(full);
    return entry.name.endsWith(".ts") ? [full] : [];
  });
}

/** Returns the module specifier of every static import in `file`. */
function imports(file: string): string[] {
  const text = fs.readFileSync(file, "utf8");
  const out: string[] = [];
  for (const match of text.matchAll(/^\s*import\s+(?:[^"']*?\s+from\s+)?["']([^"']+)["']/gm)) {
    out.push(match[1]);
  }
  return out;
}

/** Runs the CLI with the module-log loader and returns the exit status and the loaded URLs. */
function loaded(args: string[]): { code: number | null; urls: string[] } {
  const log = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "spec-ids-modules-")), "modules.log");
  const result = spawnSync(
    process.execPath,
    ["--experimental-loader", LOADER, CLI, ...args],
    {
      cwd: ROOT,
      encoding: "utf8",
      env: { ...process.env, SPEC_IDS_MODULE_LOG: log },
    },
  );
  const urls = fs.existsSync(log) ? fs.readFileSync(log, "utf8").split("\n").filter(Boolean) : [];
  return { code: result.status, urls };
}

test("PKG-002.01 metadata", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
  assert.equal(pkg.license, "MIT");
  assert.equal(pkg.engines.node, ">=22.20.0");
});

test("PKG-003.01 import of the library", () => {
  assert.equal(typeof library.checkSpecIds, "function");
  assert.equal(typeof library.parseSpec, "function");
  assert.equal(typeof library.parseLedger, "function");
  assert.equal(typeof library.addPrefix, "function");
  assert.equal(typeof library.check, "function");
  const files = {
    "openspec/spec-ids.yaml": "prefixes:\n  WID:\n    capability: widget-parsing\n    next: 2\nretired: []\n",
    "openspec/specs/widget-parsing/spec.md": "### Requirement: WID-001 One\n",
  };
  assert.deepEqual(library.checkSpecIds(files, {}), []);
  assert.deepEqual(library.check({ files, base: {} }).stdout, ["spec identifiers: ok"]);
});

test("the library loads no command-line module", () => {
  const script = `
    const lib = await import(${JSON.stringify(pathToFileURL(path.join(SRC, "index.ts")).href)});
    const out = lib.checkSpecIds({
      "openspec/spec-ids.yaml": "prefixes:\\n  WID:\\n    capability: widget-parsing\\n    next: 2\\nretired: []\\n",
      "openspec/specs/widget-parsing/spec.md": "### Requirement: WID-001 One\\n"
    }, {});
    console.log(JSON.stringify(out));
  `;
  const log = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "spec-ids-lib-")), "modules.log");
  const result = spawnSync(
    process.execPath,
    ["--experimental-loader", LOADER, "--input-type=module", "-e", script],
    { cwd: ROOT, encoding: "utf8", env: { ...process.env, SPEC_IDS_MODULE_LOG: log } },
  );
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trim(), "[]");
  const urls = fs.readFileSync(log, "utf8").split("\n").filter(Boolean);
  assert.ok(!urls.some((url) => url.includes("/src/cli/")), urls.join("\n"));
});

test("the static imports of src/cli/main.ts are only node: modules", () => {
  const specifiers = imports(CLI);
  assert.ok(specifiers.length > 0);
  assert.deepEqual(
    specifiers.filter((specifier) => !specifier.startsWith("node:")),
    [],
  );
});

test("no module outside src/cli/ imports the command-line code", () => {
  for (const file of sources(SRC)) {
    if (file.startsWith(path.join(SRC, "cli"))) continue;
    for (const specifier of imports(file)) {
      assert.ok(!specifier.includes("cli"), `${file} imports ${specifier}`);
    }
  }
});

test("no module imports an OpenSpec package", () => {
  for (const file of sources(SRC)) {
    for (const specifier of imports(file)) {
      assert.ok(!/openspec/i.test(specifier), `${file} imports ${specifier}`);
    }
  }
});

test("spec-ids check --bogus loads no command code", () => {
  const { code, urls } = loaded(["check", "--bogus"]);
  assert.equal(code, 2);
  const sourceUrls = urls.filter((url) => url.includes("/src/"));
  assert.deepEqual(sourceUrls, [pathToFileURL(CLI).href]);
});

test("PKG-004.01 help loads no YAML parser and no command code", () => {
  const { code, urls } = loaded(["--help"]);
  assert.equal(code, 0);
  assert.ok(!urls.some((url) => url.includes("yaml")), urls.join("\n"));
  assert.ok(!urls.some((url) => url.includes("/src/cli/commands/")), urls.join("\n"));
  assert.ok(!urls.some((url) => url.includes("/src/commands/")), urls.join("\n"));
});

test("PKG-004 help after a command loads no YAML parser and no command code", () => {
  const { code, urls } = loaded(["new", "--help"]);
  assert.equal(code, 0);
  assert.ok(!urls.some((url) => url.includes("yaml")), urls.join("\n"));
  assert.ok(!urls.some((url) => url.includes("/src/cli/commands/")), urls.join("\n"));
  assert.ok(!urls.some((url) => url.includes("/src/commands/")), urls.join("\n"));
});

test("PKG-003.01 main entry exports every promised operation", () => {
  const exported = library as unknown as Record<string, unknown>;
  for (const name of [
    "parseSpec",
    "parseSpecs",
    "parseLedger",
    "ledgerExists",
    "isRetired",
    "addPrefix",
    "addRetired",
    "setNext",
    "checkSpecIds",
    "citations",
    "readRepository",
    "readBase",
    "check",
    "init",
    "newId",
    "prefixAdd",
    "retire",
    "show",
    "sync",
  ]) {
    assert.equal(typeof exported[name], "function", name);
  }
  assert.equal(typeof exported.LedgerEditRefusal, "function");
  assert.equal(exported.LEDGER, "openspec/spec-ids.yaml");
});
