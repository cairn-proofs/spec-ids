/**
 * Tests for the command functions on in-memory file maps.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

import { newId, prefixAdd, retire, show, sync } from "../src/index.ts";
import { LEDGER } from "../src/ids.ts";
import { parseLedger } from "../src/ledger.ts";
import type { Files } from "../src/markdown.ts";

const spec = (body: string) => `# Specification\n\n## Purpose\nTest.\n\n## Requirements\n\n${body}`;
const req = (id: string, title: string, scenarios: string[] = []) =>
  `### Requirement: ${id} ${title}\n\nText.\n\n` +
  scenarios.map((s) => `#### Scenario: ${s}\n\n- **WHEN** x\n- **THEN** y\n\n`).join("");
const ledger = (entries: string, retired = "[]") => `prefixes:\n${entries}retired: ${retired}\n`;
const PRS = "  PRS:\n    capability: parsing\n    next: 29\n";
const WID = "  WID:\n    capability: widget-parsing\n    next: 7\n";
const parsingSpec = (body: string) => ({ "openspec/specs/parsing/spec.md": spec(body) });
const widgetSpec = (body: string) => ({ "openspec/specs/widget-parsing/spec.md": spec(body) });

test("CMD-001.01 command without a ledger", () => {
  const result = show({ files: {} }, "PRS-001");
  assert.equal(result.code, 1);
  assert.deepEqual(result.stderr, ["[ledger] openspec/spec-ids.yaml does not exist."]);
  assert.equal(result.ledger, undefined);
});

test("CMD-001.02 ledger with a failure", () => {
  const files: Files = {
    [LEDGER]: "prefixes:\n  WID:\n    capability: widget-parsing\nretired: []\n",
  };
  const result = prefixAdd({ files }, "OUT", "widget-output");
  assert.equal(result.code, 1);
  assert.deepEqual(result.stderr, [
    '[ledger] openspec/spec-ids.yaml: prefix entry "WID" needs a capability and a positive integer next.',
  ]);
  assert.equal(result.ledger, undefined);
});

test("CMD-003.01 ledger value", () => {
  const result = newId({ files: { [LEDGER]: ledger(PRS) } }, "PRS");
  assert.deepEqual(result.stdout, ["PRS-029"]);
  assert.equal(result.code, 0);
});

test("CMD-003.02 requirement in an open change", () => {
  const files: Files = {
    [LEDGER]: ledger(PRS),
    "openspec/changes/add-x/specs/document-parsing/spec.md": spec(
      req("PRS-030", "Parse a stream"),
    ),
  };
  assert.deepEqual(newId({ files }, "PRS").stdout, ["PRS-031"]);
});

test("CMD-003.03 archived change", () => {
  const files: Files = {
    [LEDGER]: ledger(PRS),
    "openspec/changes/archive/old/specs/parsing/spec.md": spec(req("PRS-040", "Old")),
  };
  assert.deepEqual(newId({ files }, "PRS").stdout, ["PRS-029"]);
});

test("CMD-003.04 unknown prefix", () => {
  const result = newId({ files: { [LEDGER]: ledger(PRS) } }, "XYZ");
  assert.equal(result.code, 1);
  assert.deepEqual(result.stderr, ["prefix XYZ is not in openspec/spec-ids.yaml."]);
});

test("CMD-003.05 no write", () => {
  const files: Files = { [LEDGER]: ledger(PRS), ...parsingSpec(req("PRS-001", "One")) };
  const snapshot = JSON.stringify(files);
  const result = newId({ files }, "PRS");
  assert.equal(result.ledger, undefined);
  assert.equal(JSON.stringify(files), snapshot);
});

test("CMD-004.01 next after a retired scenario", () => {
  const files: Files = {
    [LEDGER]: ledger(PRS, "\n  - { id: PRS-001.03, reason: merged }"),
    ...parsingSpec(req("PRS-001", "One", ["PRS-001.01 A", "PRS-001.02 B"])),
  };
  assert.deepEqual(newId({ files }, "PRS-001").stdout, ["PRS-001.04"]);
});

test("CMD-004.02 new requirement of an open change", () => {
  const files: Files = {
    [LEDGER]: ledger(PRS),
    "openspec/changes/add-x/specs/parsing/spec.md": spec(
      req("PRS-030", "New", ["PRS-030.01 First"]),
    ),
  };
  assert.deepEqual(newId({ files }, "PRS-030").stdout, ["PRS-030.02"]);
});

test("CMD-004.03 requirement without scenarios", () => {
  const files: Files = { [LEDGER]: ledger(PRS), ...parsingSpec(req("PRS-002", "Two")) };
  assert.deepEqual(newId({ files }, "PRS-002").stdout, ["PRS-002.01"]);
});

test("CMD-004.04 retired requirement", () => {
  const files: Files = { [LEDGER]: ledger(PRS, "\n  - { id: PRS-004, reason: gone }") };
  const result = newId({ files }, "PRS-004");
  assert.equal(result.code, 1);
  assert.deepEqual(result.stderr, ["requirement PRS-004 is retired."]);
});

test("CMD-004.05 unknown requirement", () => {
  const files: Files = { [LEDGER]: ledger(PRS) };
  const result = newId({ files }, "PRS-099");
  assert.equal(result.code, 1);
  assert.deepEqual(result.stderr, ["requirement PRS-099 is not in the specs."]);
});

test("CMD-005.01 new prefix", () => {
  const result = prefixAdd({ files: { [LEDGER]: ledger(WID) } }, "RWD", "widget-rules");
  assert.equal(result.code, 0);
  assert.deepEqual(result.stdout, ["Added prefix RWD for capability widget-rules."]);
  const failures: string[] = [];
  const parsed = parseLedger(result.ledger, failures);
  assert.deepEqual(failures, []);
  assert.equal(parsed!.prefixes.get("RWD")!.capability, "widget-rules");
  assert.equal(parsed!.prefixes.get("RWD")!.next, 1);
});

test("CMD-005.02 existing prefix", () => {
  const result = prefixAdd({ files: { [LEDGER]: ledger(WID) } }, "WID", "other");
  assert.equal(result.code, 1);
  assert.deepEqual(result.stderr, ["prefix WID is already in openspec/spec-ids.yaml."]);
});

test("CMD-005.03 capability with a prefix", () => {
  const result = prefixAdd({ files: { [LEDGER]: ledger(WID) } }, "WDG", "widget-parsing");
  assert.equal(result.code, 1);
  assert.deepEqual(result.stderr, ["capability widget-parsing already has the prefix WID."]);
});

test("CMD-006.01 retire a removed scenario", () => {
  const files: Files = { [LEDGER]: ledger(WID), ...widgetSpec(req("WID-002", "Key")) };
  const result = retire({ files }, "WID-002.03", "Merged into WID-002.02");
  assert.equal(result.code, 0);
  assert.deepEqual(result.stdout, ["Retired WID-002.03."]);
  const failures: string[] = [];
  const parsed = parseLedger(result.ledger, failures);
  assert.deepEqual(failures, []);
  assert.equal(parsed!.retired.get("WID-2.3")!.reason, "Merged into WID-002.02");
});

test("CMD-006.02 live identifier", () => {
  const files: Files = { [LEDGER]: ledger(WID), ...widgetSpec(req("WID-001", "One")) };
  const result = retire({ files }, "WID-001", "x");
  assert.equal(result.code, 1);
  assert.deepEqual(result.stderr, [
    "WID-001 is live in openspec/specs/widget-parsing/spec.md.",
  ]);
});

test("CMD-006.03 retired identifier", () => {
  const files: Files = { [LEDGER]: ledger(WID, "\n  - { id: WID-004, reason: gone }") };
  const result = retire({ files }, "WID-004.01", "x");
  assert.equal(result.code, 1);
  assert.deepEqual(result.stderr, ["WID-004.01 is already retired."]);
});

test("CMD-006.04 replacement that is not live", () => {
  const files: Files = { [LEDGER]: ledger(WID) };
  const result = retire({ files }, "WID-004", "moved", "RWD-099");
  assert.equal(result.code, 1);
  assert.deepEqual(result.stderr, ["replaced_by RWD-099 is not live."]);
});

test("CMD-006.05 unknown prefix", () => {
  const files: Files = { [LEDGER]: ledger(WID) };
  const result = retire({ files }, "XYZ-001", "x");
  assert.equal(result.code, 1);
  assert.deepEqual(result.stderr, ["prefix XYZ is not in openspec/spec-ids.yaml."]);
});

test("CMD-007.01 live identifier", () => {
  const text = `${"\n".repeat(11)}### Requirement: WID-002 Widget key form\n`;
  const files: Files = { [LEDGER]: ledger(WID), "openspec/specs/widget-parsing/spec.md": text };
  const result = show({ files }, "WID-002");
  assert.equal(result.code, 0);
  assert.deepEqual(result.stdout, [
    "WID-002 live",
    "openspec/specs/widget-parsing/spec.md:12 WID-002 Widget key form",
  ]);
});

test("CMD-007.02 retired identifier", () => {
  const files: Files = {
    [LEDGER]: ledger(WID, "\n  - { id: WID-004, reason: moved, replaced_by: RWD-002 }"),
  };
  const result = show({ files }, "WID-004");
  assert.deepEqual(result.stdout, [
    "WID-004 retired",
    "reason: moved",
    "replaced_by: RWD-002",
  ]);
});

test("CMD-007.03 scenario of a retired requirement", () => {
  const files: Files = { [LEDGER]: ledger(WID, "\n  - { id: WID-004, reason: moved }") };
  const result = show({ files }, "WID-004.01");
  assert.deepEqual(result.stdout, [
    "WID-004.01 retired with WID-004",
    "reason: moved",
  ]);
});

test("CMD-007.04 unknown identifier", () => {
  const result = show({ files: { [LEDGER]: ledger(WID) } }, "WID-099");
  assert.equal(result.code, 0);
  assert.deepEqual(result.stdout, ["WID-099 unknown"]);
});

test("CMD-008.01 merge added requirements", () => {
  const body = req("PRS-029", "A") + req("PRS-030", "B");
  const files: Files = { [LEDGER]: ledger(PRS), ...parsingSpec(body) };
  const result = sync({ files, base: { "openspec/specs/parsing/spec.md": spec(body) } });
  assert.equal(result.code, 0);
  assert.deepEqual(result.stdout, ["PRS: next 29 -> 31"]);
  const failures: string[] = [];
  const parsed = parseLedger(result.ledger, failures);
  assert.deepEqual(failures, []);
  assert.equal(parsed!.prefixes.get("PRS")!.next, 31);
});

test("CMD-008.02 nothing to change", () => {
  const body = req("PRS-001", "A");
  const files: Files = { [LEDGER]: ledger(PRS), ...parsingSpec(body) };
  const result = sync({ files, base: { "openspec/specs/parsing/spec.md": spec(body) } });
  assert.equal(result.code, 0);
  assert.deepEqual(result.stdout, ["next is up to date."]);
  assert.equal(result.ledger, undefined);
});

test("CMD-009.01 capability without a prefix", () => {
  const files: Files = {
    [LEDGER]: ledger(WID),
    "openspec/specs/widget-rules/spec.md": spec(req("RWD-001", "Rule")),
  };
  const result = sync({ files, base: {} });
  assert.equal(result.code, 1);
  assert.deepEqual(result.stderr, [
    "[prefix] capability widget-rules has no prefix in openspec/spec-ids.yaml.",
  ]);
  assert.equal(result.ledger, undefined);
});

test("CMD-009.02 removed requirement without a retired entry", () => {
  const files: Files = { [LEDGER]: ledger(WID), ...widgetSpec(req("WID-001", "One")) };
  const base = {
    "openspec/specs/widget-parsing/spec.md": spec(
      req("WID-001", "One") + req("WID-004", "Four"),
    ),
  };
  const result = sync({ files, base });
  assert.equal(result.code, 1);
  assert.ok(
    result.stderr.some(
      (line) => line.startsWith("[vanished-scenario]") && line.includes("WID-004"),
    ),
  );
  assert.equal(result.ledger, undefined);
});
