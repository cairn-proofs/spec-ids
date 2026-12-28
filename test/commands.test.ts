/**
 * Tests for the command functions on in-memory file maps.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

import { init, newId, prefixAdd, retire, show, sync } from "../src/index.ts";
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

test("CMD-010.01 project without a ledger", () => {
  const result = init({ files: {} });
  assert.equal(result.code, 0);
  assert.deepEqual(result.stdout, ["Created openspec/spec-ids.yaml."]);
  assert.deepEqual(result.stderr, []);
  const failures: string[] = [];
  const parsed = parseLedger(result.ledger, failures);
  assert.deepEqual(failures, []);
  assert.deepEqual([...parsed!.prefixes.keys()], []);
  assert.deepEqual([...parsed!.retired.keys()], []);
});

test("CMD-010.04 existing ledger", () => {
  const result = init({ files: { [LEDGER]: ledger(WID) } });
  assert.equal(result.code, 1);
  assert.deepEqual(result.stdout, []);
  assert.deepEqual(result.stderr, ["openspec/spec-ids.yaml already exists."]);
  assert.equal(result.ledger, undefined);
});

test("CMD-010.05 existing ledger with a failure", () => {
  const result = init({ files: { [LEDGER]: "prefixes: [\n" } });
  assert.equal(result.code, 1);
  assert.deepEqual(result.stdout, []);
  assert.deepEqual(result.stderr, ["openspec/spec-ids.yaml already exists."]);
  assert.equal(result.ledger, undefined);
});

test("CMD-010.05 existing ledger with a ledger failure", () => {
  const invalid = ledger("  WID:\n    capability: widget-parsing\n");
  const failures: string[] = [];
  parseLedger(invalid, failures);
  assert.notDeepEqual(failures, []);
  const result = init({ files: { [LEDGER]: invalid } });
  assert.equal(result.code, 1);
  assert.deepEqual(result.stdout, []);
  assert.deepEqual(result.stderr, ["openspec/spec-ids.yaml already exists."]);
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
  assert.deepEqual(result.stdout, []);
  assert.deepEqual(result.stderr, [
    "prefix XYZ is not in openspec/spec-ids.yaml. " +
      "Run spec-ids prefix add XYZ --capability <name> first.",
  ]);
  assert.equal(result.ledger, undefined);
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
  assert.deepEqual(result.stdout, []);
  assert.deepEqual(result.stderr, [
    "requirement PRS-099 is not in the main specs or in an open change spec. Add its heading " +
      "to a spec below openspec/changes/<change>/specs/ and run the command again.",
  ]);
  assert.equal(result.ledger, undefined);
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

test("CMD-001 non-mapping prefixes give a ledger failure, not an internal error", () => {
  const files: Files = { [LEDGER]: "prefixes: []\nretired: []\n" };
  const results = [
    prefixAdd({ files }, "RWD", "widget-rules"),
    sync({ files, base: {} }),
    show({ files }, "WID-001"),
  ];
  for (const result of results) {
    assert.equal(result.code, 1);
    assert.deepEqual(result.stderr, ["[ledger] openspec/spec-ids.yaml has no prefixes map."]);
    assert.equal(result.ledger, undefined);
    assert.ok(!result.stderr.some((line) => line.includes("internal error")));
  }
});

test("CMD-003 uses the highest main, open-change, and retired requirement", () => {
  const files: Files = {
    [LEDGER]: ledger(PRS, "\n  - { id: PRS-040, reason: gone }"),
    ...parsingSpec(req("PRS-030", "Main")),
    "openspec/changes/add-x/specs/parsing/spec.md": spec(
      req("PRS-035", "Open") + "### Requirement: PRS-099Malformed\n",
    ),
  };
  const result = newId({ files }, "PRS");
  assert.equal(result.code, 0);
  assert.deepEqual(result.stdout, ["PRS-041"]);
});

test("CMD-006 rejects an empty reason and checks failures in order", () => {
  const retired = "\n  - { id: WID-004, reason: gone }";
  const noSpecs: Files = { [LEDGER]: ledger(WID, retired) };
  const live: Files = {
    [LEDGER]: ledger(WID, retired),
    ...widgetSpec(req("WID-001", "One") + req("WID-004", "Four")),
  };
  const cases: Array<[string, Files, string, string, string, string | undefined]> = [
    [
      "prefix before reason",
      noSpecs,
      "XYZ-001",
      "  ",
      "prefix XYZ is not in openspec/spec-ids.yaml.",
      undefined,
    ],
    [
      "live before retired and reason",
      live,
      "WID-004",
      "  ",
      "WID-004 is live in openspec/specs/widget-parsing/spec.md.",
      undefined,
    ],
    [
      "retired before reason",
      noSpecs,
      "WID-004",
      "  ",
      "WID-004 is already retired.",
      undefined,
    ],
    ["empty reason before replacement", noSpecs, "WID-005", "  ", "reason is empty.", "RWD-099"],
  ];
  for (const [name, files, id, reason, expected, replacedBy] of cases) {
    const result = retire({ files }, id, reason, replacedBy);
    assert.equal(result.code, 1, name);
    assert.deepEqual(result.stderr, [expected], name);
    assert.equal(result.ledger, undefined, name);
  }
  const replacement = retire({ files: noSpecs }, "WID-005", "moved", "RWD-099");
  assert.equal(replacement.code, 1);
  assert.deepEqual(replacement.stderr, ["replaced_by RWD-099 is not live."]);
});

test("CMD-007 shows live and retired blocks with live first", () => {
  const files: Files = {
    [LEDGER]: ledger(WID, "\n  - { id: WID-002, reason: moved, replaced_by: RWD-002 }"),
    "openspec/specs/widget-parsing/spec.md": "### Requirement: WID-002 Widget key form\n",
  };
  const result = show({ files }, "WID-002");
  assert.equal(result.code, 0);
  assert.deepEqual(result.stdout, [
    "WID-002 live",
    "openspec/specs/widget-parsing/spec.md:1 WID-002 Widget key form",
    "WID-002 retired",
    "reason: moved",
    "replaced_by: RWD-002",
  ]);
});

test("CMD-008 a second sync is idempotent", () => {
  const body = req("PRS-029", "A") + req("PRS-030", "B");
  const files: Files = {
    [LEDGER]: ledger(PRS),
    ...parsingSpec(body),
  };
  const base = { "openspec/specs/parsing/spec.md": spec(body) };
  const first = sync({ files, base });
  assert.equal(first.code, 0);
  assert.deepEqual(first.stdout, ["PRS: next 29 -> 31"]);
  files[LEDGER] = first.ledger!;
  const snapshot = JSON.stringify(files);
  const second = sync({ files, base });
  assert.equal(second.code, 0);
  assert.deepEqual(second.stdout, ["next is up to date."]);
  assert.equal(second.ledger, undefined);
  assert.equal(JSON.stringify(files), snapshot);
});

test("CMD-009 base read errors refuse the sync", () => {
  const files: Files = { [LEDGER]: ledger(WID), ...widgetSpec(req("WID-001", "One")) };
  const result = sync({ files, base: new Error("bogus: unknown revision") });
  assert.equal(result.code, 1);
  assert.deepEqual(result.stderr, [
    "[vanished-scenario] cannot read the main specs at the base ref: bogus: unknown revision",
  ]);
  assert.equal(result.ledger, undefined);
});

test("commands accept unpadded identifiers and publish padded forms", () => {
  const scenarioFiles: Files = {
    [LEDGER]: ledger(PRS, "\n  - { id: PRS-001.03, reason: merged }"),
    ...parsingSpec(req("PRS-001", "One", ["PRS-001.01 A", "PRS-001.02 B"])),
  };
  assert.deepEqual(newId({ files: scenarioFiles }, "PRS-1").stdout, ["PRS-001.04"]);

  const retireFiles: Files = { [LEDGER]: ledger(WID) };
  const retired = retire({ files: retireFiles }, "WID-4", "moved");
  assert.equal(retired.code, 0);
  assert.deepEqual(retired.stdout, ["Retired WID-004."]);
  const failures: string[] = [];
  const parsed = parseLedger(retired.ledger, failures);
  assert.deepEqual(failures, []);
  assert.equal(parsed!.retired.get("WID-4")!.reason, "moved");

  const shown = show({ files: { [LEDGER]: ledger(WID, "\n  - { id: WID-004, reason: moved }") } }, "WID-4");
  assert.deepEqual(shown.stdout, ["WID-004 retired", "reason: moved"]);
});

test("CMD-008 sync updates every prefix once", () => {
  const parsing = req("PRS-029", "A") + req("PRS-030", "B");
  const widget = req("WID-002", "Two");
  const files: Files = {
    [LEDGER]: ledger(PRS + "  WID:\n    capability: widget-parsing\n    next: 2\n"),
    "openspec/specs/parsing/spec.md": spec(parsing),
    "openspec/specs/widget-parsing/spec.md": spec(widget),
  };
  const base = {
    "openspec/specs/parsing/spec.md": spec(parsing),
    "openspec/specs/widget-parsing/spec.md": spec(widget),
  };
  const result = sync({ files, base });
  assert.equal(result.code, 0);
  assert.deepEqual(result.stdout, ["PRS: next 29 -> 31", "WID: next 2 -> 3"]);
  const failures: string[] = [];
  const parsed = parseLedger(result.ledger, failures);
  assert.deepEqual(failures, []);
  assert.equal(parsed!.prefixes.get("PRS")!.next, 31);
  assert.equal(parsed!.prefixes.get("WID")!.next, 3);
  assert.deepEqual([...parsed!.retired.keys()], []);
});
