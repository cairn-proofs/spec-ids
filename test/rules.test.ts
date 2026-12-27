/**
 * Tests for the identifier rules, on the fixture of the store's self-test.
 *
 * The fixture and the needles are those of `scripts/check-spec-ids.ts` at 6060c93, without
 * the contract-store scenarios. The tests of `identifier-check` that the self-test does not
 * cover and that need no process follow them.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

import { LEDGER } from "../src/ids.ts";
import { checkSpecIds, citations } from "../src/rules.ts";
import { links, SPEC_PATH, type Files } from "../src/markdown.ts";

const spec = (cap: string, body: string) =>
  `# ${cap} Specification\n\n## Purpose\nTest.\n\n## Requirements\n\n${body}`;
const req = (id: string, title: string, scenarios: string[]) =>
  `### Requirement: ${id} ${title}\n\nText.\n\n` +
  scenarios.map((s) => `#### Scenario: ${s}\n\n- **WHEN** x\n- **THEN** y\n\n`).join("");
const sidBody = [
  req("WID-001", "One widget key", ["WID-001.01 Missing key"]),
  req("WID-002", "Widget key form", ["WID-002.01 Valid key", "WID-002.02 Uppercase letters"]),
  req("WID-003", "Unique widget keys", ["WID-003.01 Duplicate key"]),
  req("WID-004", "Widget size", ["WID-004.01 Zero size"]),
  req("WID-005", "One widget per type", ["WID-005.01 Shared type"]),
  req("WID-006", "Widget key of a part", ["WID-006.01 Key on a part"]),
].join("");
const ledger = (extra = "", retired = "[]") =>
  `prefixes:\n  WID:\n    capability: widget-parsing\n    next: 7\n    implemented-by: binding\n  OUT:\n    capability: widget-output\n    next: 2\n    implemented-by: binding\n${extra}retired: ${retired}\n`;
const fixture = () => {
  const files: Files = {
    [LEDGER]: ledger(),
    "openspec/specs/widget-parsing/spec.md": spec("widget-parsing", sidBody),
    "openspec/specs/widget-output/spec.md": spec(
      "widget-output",
      req("OUT-001", "Widget output resolves", ["OUT-001.01 Same widget"]).replace(
        "Text.",
        "The widget key follows [WID-002].",
      ),
    ),
    "docs/guide.md":
      "See [the key form](../openspec/specs/widget-parsing/spec.md#requirement-wid-002-widget-key-form).\n",
  };
  const base: Files = Object.fromEntries(Object.entries(files).filter(([file]) => SPEC_PATH.test(file)));
  return { files, base };
};
const WID = "openspec/specs/widget-parsing/spec.md";
const replace = (files: Files, file: string, from: string, to: string) => {
  if (!files[file].includes(from)) throw new Error(`fixture has no "${from}"`);
  files[file] = files[file].replace(from, to);
};

/** `expect` null: zero failures. Otherwise some failure starts with `[rule]` and has `needle`. */
const scenario = (
  name: string,
  mutate: (f: { files: Files; base: Files }) => void,
  expect: { rule: string; needle: string } | null,
) => {
  test(name, () => {
    const f = fixture();
    mutate(f);
    const out = checkSpecIds(f.files, f.base);
    const ok =
      expect === null
        ? out.length === 0
        : out.some((line) => line.startsWith(`[${expect.rule}]`) && line.includes(expect.needle));
    assert.ok(ok, JSON.stringify(out));
  });
};

scenario("baseline has zero failures", () => {}, null);
scenario("requirement-id: Well-formed identifier", () => {}, null);
scenario(
  "requirement-id: No identifier",
  (f) => replace(f.files, WID, "Requirement: WID-002 Widget key form", "Requirement: Widget key form"),
  { rule: "requirement-id", needle: '"Widget key form"' },
);
scenario(
  "requirement-id: Under-padded number",
  (f) => replace(f.files, WID, "Requirement: WID-002 Widget", "Requirement: WID-2 Widget"),
  { rule: "requirement-id", needle: '"WID-2 Widget key form"' },
);
scenario("scenario-id: Well-formed identifier", () => {}, null);
scenario(
  "scenario-id: Under-padded sub-number",
  (f) => replace(f.files, WID, "Scenario: WID-002.01 Valid key", "Scenario: WID-002.1 Valid key"),
  { rule: "scenario-id", needle: '"WID-002.1 Valid key"' },
);
scenario(
  "scenario-id: Surplus leading zero",
  (f) => replace(f.files, WID, "Scenario: WID-002.01 Valid key", "Scenario: WID-002.001 Valid key"),
  { rule: "scenario-id", needle: '"WID-002.001 Valid key"' },
);
scenario(
  "scenario-id: Wide sub-number",
  (f) =>
    replace(
      f.files,
      WID,
      "#### Scenario: WID-002.02",
      "#### Scenario: WID-002.100 Valid key\n\n- **WHEN** x\n- **THEN** y\n\n#### Scenario: WID-002.02",
    ),
  null,
);
scenario(
  "scenario-parent: Scenario under another requirement",
  (f) =>
    replace(
      f.files,
      WID,
      "#### Scenario: WID-002.02",
      "#### Scenario: WID-003.02 Misplaced\n\n- **WHEN** x\n- **THEN** y\n\n#### Scenario: WID-002.02",
    ),
  { rule: "scenario-parent", needle: '"WID-003.02 Misplaced" is under WID-002' },
);
scenario("ledger: Prefix entry", () => {}, null);
scenario("ledger: Missing ledger", (f) => delete f.files[LEDGER], {
  rule: "ledger",
  needle: "does not exist",
});
scenario(
  "prefix: Wrong prefix",
  (f) =>
    replace(
      f.files,
      WID,
      "### Requirement: WID-006",
      "### Requirement: OUT-012 One widget key\n\nText.\n\n### Requirement: WID-006",
    ),
  { rule: "prefix", needle: '"OUT-012 One widget key" uses OUT' },
);
scenario(
  "prefix: Capability without a prefix",
  (f) => (f.files["openspec/specs/new-capability/spec.md"] = spec("new-capability", "")),
  { rule: "prefix", needle: "capability new-capability has no prefix" },
);
scenario(
  "duplicate-id: Duplicate requirement identifier",
  (f) => replace(f.files, WID, "Requirement: WID-005 One", "Requirement: WID-004 One"),
  { rule: "duplicate-id", needle: "WID-004 is on 2 headings" },
);
scenario(
  "next: Number at the high-water mark",
  (f) => (f.files[WID] += req("WID-007", "Too far", ["WID-007.01 Example"])),
  { rule: "next", needle: '"WID-007 Too far"' },
);
scenario(
  "missing-id: Requirement removed without a ledger entry",
  (f) => replace(f.files, WID, req("WID-004", "Widget size", ["WID-004.01 Zero size"]), ""),
  { rule: "missing-id", needle: "WID-004 is neither live nor retired" },
);
scenario(
  "vanished-scenario: Scenario removed without a ledger entry",
  (f) =>
    replace(
      f.base,
      WID,
      "#### Scenario: WID-002.02",
      "#### Scenario: WID-002.03 Removed\n\n- **WHEN** x\n- **THEN** y\n\n#### Scenario: WID-002.02",
    ),
  { rule: "vanished-scenario", needle: "WID-002.03 is in the base specs" },
);
scenario(
  "retired-reuse: Retired identifier on a heading",
  (f) => (f.files[LEDGER] = ledger("", "\n  - { id: WID-004, reason: test }")),
  { rule: "retired-reuse", needle: "retired identifier WID-004" },
);
const relocate = (f: { files: Files }, target: string) => {
  replace(f.files, WID, req("WID-004", "Widget size", ["WID-004.01 Zero size"]), "");
  f.files["openspec/specs/widget-rules/spec.md"] = spec(
    "widget-rules",
    req("RWD-001", "Analysis", ["RWD-001.01 Example"]) +
      req("RWD-002", "Key count", ["RWD-002.01 Example"]),
  );
  f.files[LEDGER] = ledger(
    "  RWD:\n    capability: widget-rules\n    next: 3\n    implemented-by: binding\n",
    `\n  - { id: WID-004, reason: moved, replaced_by: ${target} }`,
  );
};
scenario("replaced-by: Relocated requirement", (f) => relocate(f, "RWD-002"), null);
scenario("replaced-by: Relocation to a missing identifier", (f) => relocate(f, "RWD-099"), {
  rule: "replaced-by",
  needle: "replaced_by RWD-099",
});
scenario("citation: Citation of a live requirement", () => {}, null);
scenario(
  "citation: Citation of an unknown identifier",
  (f) => (f.files["docs/other.md"] = "Follows [WID-099].\n"),
  { rule: "citation", needle: "docs/other.md:1: citation [WID-099]" },
);
scenario(
  "citation: NIST control in brackets",
  (f) => (f.files["docs/other.md"] = "Follows [CM-8](#cm-8-system-component-inventory) and [AC-2].\n"),
  null,
);
scenario("link: Link to a live heading", () => {}, null);
scenario(
  "link: Link to a missing heading",
  (f) =>
    (f.files["docs/other.md"] =
      "[Gone](../openspec/specs/widget-parsing/spec.md#requirement-wid-099-gone)\n"),
  { rule: "link", needle: "#requirement-wid-099-gone" },
);
scenario("scope: Clean corpus", () => {}, null);
scenario(
  "scope: Failure message",
  (f) => replace(f.files, WID, "Requirement: WID-002 Widget key form", "Requirement: Widget key form"),
  { rule: "requirement-id", needle: '"Widget key form"' },
);
scenario(
  "scope: Change specs are out of scope",
  (f) => (f.files["openspec/changes/x/specs/y/spec.md"] = spec("y", "### Requirement: No id\n\n")),
  null,
);
scenario(
  "retired-scenarios: Requirement and its scenarios removed",
  (f) => {
    replace(f.files, WID, req("WID-004", "Widget size", ["WID-004.01 Zero size"]), "");
    f.files[LEDGER] = ledger("", "\n  - { id: WID-004, reason: test }");
    f.files["docs/other.md"] = "Follows [WID-004.01].\n";
  },
  null,
);
scenario(
  "retired-scenarios: Scenario removed from a live requirement",
  (f) =>
    replace(
      f.base,
      WID,
      "#### Scenario: WID-002.02",
      "#### Scenario: WID-002.03 Removed\n\n- **WHEN** x\n- **THEN** y\n\n#### Scenario: WID-002.02",
    ),
  { rule: "vanished-scenario", needle: "WID-002.03 is in the base specs" },
);
scenario(
  "code spans and fences are not citations",
  (f) => (f.files["docs/other.md"] = "Write `[WID-099]` like this.\n\n```\n[WID-098]\n```\n"),
  null,
);

const cite = (id: string, text: string) => (f: { files: Files }) => {
  const heading = new RegExp(`(### Requirement: ${id} [^\\n]*\\n\\n)Text\\.`);
  if (!heading.test(f.files[WID])) throw new Error(`fixture has no requirement ${id}`);
  f.files[WID] = f.files[WID].replace(heading, `$1${text}`);
};
scenario("forward-citation: Backward citation", cite("WID-003", "See [WID-001]."), null);
scenario("forward-citation: Forward citation in the text", cite("WID-001", "See [WID-004]."), {
  rule: "forward-citation",
  needle: "WID-001 cites WID-004, which is below it",
});
scenario(
  "forward-citation: Forward citation in a scenario",
  (f) =>
    replace(
      f.files,
      WID,
      "#### Scenario: WID-001.01 Missing key\n\n- **WHEN** x",
      "#### Scenario: WID-001.01 Missing key\n\n- **WHEN** x per [WID-004]",
    ),
  { rule: "forward-citation", needle: "WID-001 cites WID-004, which is below it" },
);
scenario("forward-citation: Forward citation of a scenario", cite("WID-001", "See [WID-004.01]."), {
  rule: "forward-citation",
  needle: "WID-001 cites WID-004.01, which is below it",
});
scenario("forward-citation: Own scenario", cite("WID-002", "See [WID-002.01]."), null);
scenario(
  "forward-citation: Another spec",
  (f) =>
    replace(
      f.files,
      "openspec/specs/widget-output/spec.md",
      "[WID-002]",
      "[WID-002] and [WID-006]",
    ),
  null,
);
scenario("forward-citation: Code span", cite("WID-001", "See `[WID-004]`."), null);
scenario(
  "forward-citation: Backward citation of a higher identifier",
  (f) => {
    const blocks = f.files[WID].split("### Requirement: ");
    [blocks[1], blocks[2]] = [blocks[2], blocks[1]];
    f.files[WID] = blocks.join("### Requirement: ");
    cite("WID-001", "See [WID-002].")(f);
  },
  null,
);

// identifier-grammar scenarios that need the rules.
scenario(
  "IDG-004.01 ledger entry with an unpadded number",
  (f) => (f.files[LEDGER] = ledger("", "\n  - { id: WID-4, reason: test }")),
  { rule: "retired-reuse", needle: "retired identifier WID-004" },
);
scenario(
  "IDG-005.02 citation in code",
  (f) => (f.files["docs/other.md"] = "Write `[WID-099]` like this.\n\n```\n[WID-098]\n```\n"),
  null,
);
scenario("LDG-001.01 missing ledger", (f) => delete f.files[LEDGER], {
  rule: "ledger",
  needle: "openspec/spec-ids.yaml does not exist",
});
scenario(
  "LDG-003.04 scenario of a retired requirement",
  (f) => {
    replace(f.files, WID, req("WID-004", "Widget size", ["WID-004.01 Zero size"]), "");
    f.files[LEDGER] = ledger("", "\n  - { id: WID-004, reason: test }");
    f.files["docs/other.md"] = "Follows [WID-004.01].\n";
  },
  null,
);

// identifier-check scenarios that the self-test does not cover and that need no process.
test("CHK-001.01 clean project", () => {
  const f = fixture();
  assert.deepEqual(checkSpecIds(f.files, f.base), []);
});
test("CHK-001.02 change specs are out of scope", () => {
  const f = fixture();
  f.files["openspec/changes/x/specs/y/spec.md"] = spec("y", "### Requirement: No id\n\n");
  assert.deepEqual(checkSpecIds(f.files, f.base), []);
});
test("CHK-003.01 heading failure before ledger failure", () => {
  const f = fixture();
  replace(f.files, WID, "Requirement: WID-002 Widget key form", "Requirement: Widget key form");
  delete f.files[LEDGER];
  const out = checkSpecIds(f.files, f.base);
  assert.match(out[0], /^\[requirement-id\]/);
  assert.ok(out.some((line) => line.startsWith("[ledger]")));
  assert.ok(out.findIndex((line) => line.startsWith("[requirement-id]")) < out.findIndex((line) => line.startsWith("[ledger]")));
});
test("CHK-005.03 capability with two prefixes", () => {
  const f = fixture();
  f.files[LEDGER] = ledger("  WDG:\n    capability: widget-parsing\n    next: 1\n");
  const out = checkSpecIds(f.files, f.base);
  assert.ok(
    out.some(
      (line) =>
        line.startsWith("[prefix]") &&
        line.includes("capability widget-parsing has 2 prefixes: WID, WDG"),
    ),
  );
});
test("CHK-008.02 requirement removed with its prefix", () => {
  const f = fixture();
  f.base["openspec/specs/widget-rules/spec.md"] = spec(
    "widget-rules",
    req("RWD-001", "Rule", ["RWD-001.01 Example"]),
  );
  const out = checkSpecIds(f.files, f.base);
  assert.ok(
    out.some(
      (line) =>
        line.startsWith("[vanished-scenario]") && line.includes("RWD-001 is in the base specs"),
    ),
  );
});
test("CHK-008.03 requirement removed below next", () => {
  const f = fixture();
  replace(f.files, WID, req("WID-004", "Widget size", ["WID-004.01 Zero size"]), "");
  const out = checkSpecIds(f.files, f.base);
  assert.ok(out.some((line) => line.startsWith("[missing-id]") && line.includes("WID-004")));
  assert.ok(
    !out.some(
      (line) => line.startsWith("[vanished-scenario]") && line.includes("WID-004 is in the base specs"),
    ),
  );
});
test("CHK-008.05 unknown base ref", () => {
  const f = fixture();
  const out = checkSpecIds(f.files, new Error("bogus: unknown revision"));
  assert.ok(
    out.some((line) =>
      line.startsWith("[vanished-scenario] cannot read the main specs at the base ref: bogus: "),
    ),
  );
});
test("CHK-013.03 link to a bracketed heading", () => {
  const f = fixture();
  f.files["openspec/specs/encryption/spec.md"] = spec(
    "encryption",
    "### Requirement: [ENCRYPT-001] TLS 1.2+ for all data in transit\n\nText.\n\n",
  );
  f.files[LEDGER] =
    "prefixes:\n  ENCRYPT:\n    capability: encryption\n    next: 2\n  WID:\n    capability: widget-parsing\n    next: 7\n  OUT:\n    capability: widget-output\n    next: 2\nretired: []\n";
  f.files["docs/other.md"] =
    "[TLS](../openspec/specs/encryption/spec.md#requirement-encrypt-001-tls-12-for-all-data-in-transit)\n";
  const out = checkSpecIds(f.files, f.base);
  assert.ok(!out.some((line) => line.startsWith("[link]")), JSON.stringify(out));
});

test("CHK-003 failures follow the rule order", () => {
  const f = fixture();
  f.files[WID] = f.files[WID].replace(
    req("WID-005", "One widget per type", ["WID-005.01 Shared type"]),
    "",
  );
  f.files[WID] +=
    "### Requirement: Broken\n\n" +
    req("WID-008", "Eight", []) +
    req("WID-008", "Eight again", []);
  f.files[LEDGER] = ledger(
    "  bad:\n    capability: x\n",
    "\n  - { id: WID-004, reason: moved, replaced_by: RWD-099 }",
  );
  f.files["openspec/specs/widget-rules/spec.md"] = spec("widget-rules", "");
  f.files["docs/other.md"] =
    "Unknown [WID-099].\n\n" +
    "[Gone](../openspec/specs/widget-parsing/spec.md#requirement-wid-099-gone)\n";
  const base = new Error("HEAD: missing");
  cite("WID-001", "See [WID-006].")(f);

  const out = checkSpecIds(f.files, base);
  const rank = new Map([
    ["requirement-id", 0],
    ["scenario-id", 0],
    ["scenario-parent", 0],
    ["duplicate-id", 1],
    ["ledger", 2],
    ["prefix", 3],
    ["next", 4],
    ["missing-id", 5],
    ["vanished-scenario", 6],
    ["retired-reuse", 7],
    ["replaced-by", 7],
    ["citation", 8],
    ["link", 8],
    ["forward-citation", 9],
  ]);
  const seen = new Set<string>();
  let previous = -1;
  for (const line of out) {
    const rule = /^\[([^\]]+)\]/.exec(line)?.[1];
    assert.ok(rule !== undefined && rank.has(rule), line);
    const current = rank.get(rule)!;
    assert.ok(current >= previous, `rule order failed:\n${out.join("\n")}`);
    previous = current;
    seen.add(rule);
  }
  for (const rule of [
    "requirement-id",
    "duplicate-id",
    "ledger",
    "prefix",
    "next",
    "missing-id",
    "vanished-scenario",
    "retired-reuse",
    "replaced-by",
    "citation",
    "link",
    "forward-citation",
  ]) {
    assert.ok(seen.has(rule), `missing ${rule}:\n${out.join("\n")}`);
  }
});

test("CHK-004 duplicate scenario identifiers fail", () => {
  const f = fixture();
  replace(
    f.files,
    WID,
    "#### Scenario: WID-002.02 Uppercase letters",
    "#### Scenario: WID-002.01 Duplicate",
  );
  const out = checkSpecIds(f.files, f.base);
  assert.ok(
    out.some(
      (line) =>
        line.startsWith("[duplicate-id]") && line.includes("WID-002.01 is on 2 headings"),
    ),
    JSON.stringify(out),
  );
});

test("CHK-013 links accept titles and ignore excluded target characters", () => {
  assert.deepEqual(
    [...links('[Good](../openspec/specs/widget-parsing/spec.md#anchor "Title")')],
    ["../openspec/specs/widget-parsing/spec.md#anchor"],
  );
  for (const text of ["[a](target#one(two)", "[b](target#one]two)"]) {
    assert.deepEqual([...links(text)], [], text);
  }

  const f = fixture();
  f.files["docs/other.md"] =
    '[Titled](../openspec/specs/widget-parsing/spec.md#requirement-wid-002-widget-key-form "Key form")\n' +
    '[Excluded](../openspec/specs/widget-parsing/spec.md#bad(anchor))\n';
  let out = checkSpecIds(f.files, f.base);
  assert.ok(!out.some((line) => line.startsWith("[link]")), JSON.stringify(out));

  f.files["docs/other.md"] =
    '[Titled](../openspec/specs/widget-parsing/spec.md#requirement-wid-099-gone "Gone")\n';
  out = checkSpecIds(f.files, f.base);
  assert.ok(
    out.some(
      (line) => line.startsWith("[link]") && line.includes("#requirement-wid-099-gone"),
    ),
    JSON.stringify(out),
  );
});

test("IDG-005 links in inline code and fences are not links", () => {
  const f = fixture();
  f.files["docs/other.md"] =
    "`[inline](../openspec/specs/widget-parsing/spec.md#missing-inline)`\n\n" +
    "```\n[fenced](../openspec/specs/widget-parsing/spec.md#missing-fenced)\n```\n\n" +
    "~~~\n[tilde](../openspec/specs/widget-parsing/spec.md#missing-tilde)\n~~~\n";
  const out = checkSpecIds(f.files, f.base);
  assert.ok(!out.some((line) => line.startsWith("[link]")), JSON.stringify(out));
});

test("citations yields bracketed identifiers with file and line", () => {
  const files: Files = {
    "docs/a.md": "See [WID-002] and `[OUT-009]`.\n\n~~~\n[PRS-007]\n~~~\n[AC-2]\n",
  };
  assert.deepEqual([...citations(files)], [
    { file: "docs/a.md", line: 1, id: "WID-2", cited: "WID-002" },
    { file: "docs/a.md", line: 6, id: "AC-2", cited: "AC-2" },
  ]);
});
