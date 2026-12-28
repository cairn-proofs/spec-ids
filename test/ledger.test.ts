/**
 * Tests for the ledger parser and the in-place ledger edits.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

import { LEDGER, ledgerExists, parseLedger } from "../src/index.ts";
import { addPrefix, addRetired, LedgerEditRefusal, setNext } from "../src/ledger-edit.ts";

const parse = (text: string | undefined) => {
  const failures: string[] = [];
  const ledger = parseLedger(text, failures);
  return { failures, ledger };
};

const valid = `prefixes:
  WID:
    capability: widget-parsing
    next: 7
    implemented-by: binding
retired: []
`;

/** Checks that every old line stays in order and that only `added` new lines appear. */
function checkPreserved(before: string, after: string, added: number): void {
  const oldLines = before.split("\n");
  const newLines = after.split("\n");
  let at = 0;
  for (const line of oldLines) {
    const found = newLines.indexOf(line, at);
    assert.notEqual(found, -1, `old line is missing or out of order: ${JSON.stringify(line)}`);
    at = found + 1;
  }
  assert.equal(newLines.length - oldLines.length, added);
}

test("LDG-001.02 library caller without a ledger", () => {
  assert.equal(ledgerExists({}), false);
  assert.equal(ledgerExists({ [LEDGER]: valid }), true);
});

test("LDG-002.01 valid prefix entry", () => {
  assert.deepEqual(parse(valid).failures, []);
});

test("LDG-002.02 unknown field", () => {
  const { failures, ledger } = parse(valid);
  assert.deepEqual(failures, []);
  assert.equal(ledger!.prefixes.get("WID")!.fields["implemented-by"], "binding");
});

test("LDG-002.03 long prefix", () => {
  const { failures } = parse(
    "prefixes:\n  PIPELINE:\n    capability: pipeline\n    next: 15\nretired: []\n",
  );
  assert.deepEqual(failures, []);
});

test("LDG-002.04 entry without next", () => {
  const { failures } = parse(
    "prefixes:\n  OUT:\n    capability: widget-output\nretired: []\n",
  );
  assert.deepEqual(failures, [
    '[ledger] openspec/spec-ids.yaml: prefix entry "OUT" needs a capability and a positive integer next.',
  ]);
});

test("LDG-002.05 no prefixes map", () => {
  const { failures } = parse("retired: []\n");
  assert.deepEqual(failures, ["[ledger] openspec/spec-ids.yaml has no prefixes map."]);
});

test("LDG-002.06 not YAML", () => {
  const { failures } = parse("prefixes: [\n");
  assert.match(failures[0], /^\[ledger\] openspec\/spec-ids\.yaml is not valid YAML: /);
});

test("LDG-002.07 next above the bound", () => {
  const start = performance.now();
  const { failures } = parse(
    "prefixes:\n  OUT:\n    capability: widget-output\n    next: 1000000000000000\nretired: []\n",
  );
  assert.deepEqual(failures, [
    '[ledger] openspec/spec-ids.yaml: prefix entry "OUT" needs a capability and a positive integer next.',
  ]);
  assert.ok(performance.now() - start < 1000);
});

test("LDG-003.01 no retired list", () => {
  const { failures } = parse("prefixes: {}\n");
  assert.deepEqual(failures, ["[ledger] openspec/spec-ids.yaml has no retired list."]);
});

test("LDG-003.02 entry without a reason", () => {
  const { failures } = parse("prefixes: {}\nretired:\n  - { id: WID-004 }\n");
  assert.deepEqual(failures, [
    '[ledger] openspec/spec-ids.yaml: retired entry {"id":"WID-004"} needs a well-formed id and a reason.',
  ]);
});

test("LDG-003.03 malformed replaced_by", () => {
  const { failures } = parse(
    "prefixes: {}\nretired:\n  - { id: WID-004, reason: moved, replaced_by: later }\n",
  );
  assert.deepEqual(failures, [
    "[ledger] openspec/spec-ids.yaml: replaced_by of WID-004 is not a well-formed identifier.",
  ]);
});

const rich = `# Ledger of the widget project.
prefixes:
  WID:
    capability: widget-parsing
    next: 7
    implemented-by: binding
  OUT:
    capability: widget-output
    next: 2
    implemented-by: binding
retired:
  # A folded reason stays folded.
  - id: WID-003
    reason: >-
      Merged into WID-002
      after the review.
    implemented-by: binding
`;

test("LDG-004.01 edit of a ledger with comments, folded reasons and unknown fields", () => {
  const edited = addRetired(rich, { id: "WID-005", reason: "Merged into WID-002" });
  checkPreserved(rich, edited, 2);
  const { failures, ledger } = parse(edited);
  assert.deepEqual(failures, []);
  assert.equal(ledger!.retired.get("WID-5")!.reason, "Merged into WID-002");
  assert.match(edited, /reason: >-\n {6}Merged into WID-002\n {6}after the review\./);
});

test("LDG-004.01 addPrefix keeps the old lines", () => {
  const edited = addPrefix(rich, "RWD", "widget-rules");
  checkPreserved(rich, edited, 3);
  const { failures, ledger } = parse(edited);
  assert.deepEqual(failures, []);
  assert.equal(ledger!.prefixes.get("RWD")!.next, 1);
});

test("LDG-004.02 empty collections", () => {
  const empty = "prefixes: {}\nretired: []\n";
  const withPrefix = addPrefix(empty, "RWD", "widget-rules");
  const withRetired = addRetired(withPrefix, { id: "RWD-001", reason: "moved" });
  const { failures, ledger } = parse(withRetired);
  assert.deepEqual(failures, []);
  assert.equal(ledger!.prefixes.get("RWD")!.capability, "widget-rules");
  assert.equal(ledger!.retired.get("RWD-1")!.reason, "moved");
});

test("LDG-004.03 change of next", () => {
  const text = "prefixes:\n  PRS:\n    capability: parsing\n    next: 29\n  OUT:\n    capability: output\n    next: 2\nretired: []\n";
  const edited = setNext(text, "PRS", 31);
  const oldLines = text.split("\n");
  const newLines = edited.split("\n");
  assert.equal(newLines.length, oldLines.length);
  const changed = oldLines.map((line, index) => (line === newLines[index] ? null : index));
  assert.deepEqual(changed.filter((index) => index !== null), [3]);
  assert.equal(newLines[3], "    next: 31");
  assert.deepEqual(parse(edited).failures, []);
});

test("LDG-004.04 flow collection with entries", () => {
  const flowRetired = "prefixes: {}\nretired: [ { id: WID-004, reason: moved } ]\n";
  assert.throws(
    () => addRetired(flowRetired, { id: "WID-005", reason: "x" }),
    (error: unknown) => {
      assert.ok(error instanceof LedgerEditRefusal);
      assert.equal(
        error.message,
        "openspec/spec-ids.yaml: retired is a flow collection with entries; edit it by hand.",
      );
      return true;
    },
  );
  const flowPrefixes =
    "prefixes: { WID: { capability: widget-parsing, next: 7 } }\nretired: []\n";
  assert.throws(
    () => addPrefix(flowPrefixes, "RWD", "widget-rules"),
    (error: unknown) => {
      assert.ok(error instanceof LedgerEditRefusal);
      assert.equal(
        error.message,
        "openspec/spec-ids.yaml: prefixes is a flow collection with entries; edit it by hand.",
      );
      return true;
    },
  );
});

test("a ledger with no final newline keeps none after an edit", () => {
  const text = "prefixes:\n  WID:\n    capability: widget-parsing\n    next: 7\nretired: []";
  assert.deepEqual(parse(text).failures, []);
  const edited = addRetired(text, { id: "WID-004", reason: "moved" });
  assert.equal(edited.endsWith("\n"), false);
  assert.deepEqual(parse(edited).failures, []);
  const withPrefix = addPrefix(text, "RWD", "widget-rules");
  assert.equal(withPrefix.endsWith("\n"), false);
  assert.deepEqual(parse(withPrefix).failures, []);
});

test("LDG-002 non-mapping prefixes values are rejected", () => {
  const cases: Array<[string, string]> = [
    ["sequence", "prefixes: []\nretired: []\n"],
    ["set", "prefixes: !!set\n  WID:\n  OUT:\nretired: []\n"],
    [
      "omap",
      "prefixes: !!omap\n  - WID:\n      capability: widget-parsing\n      next: 7\nretired: []\n",
    ],
    [
      "pairs",
      "prefixes: !!pairs\n  - WID:\n      capability: widget-parsing\n      next: 7\nretired: []\n",
    ],
    ["scalar", "prefixes: 7\nretired: []\n"],
    ["null", "prefixes: null\nretired: []\n"],
  ];
  for (const [name, text] of cases) {
    const { failures, ledger } = parse(text);
    assert.deepEqual(failures, ["[ledger] openspec/spec-ids.yaml has no prefixes map."], name);
    assert.deepEqual([...ledger!.prefixes], [], name);
  }
});

test("LDG-002 malformed prefix keys and entry values are rejected", () => {
  const cases: Array<[string, string, string]> = [
    ["lowercase prefix", "wid", "capability: widget-parsing\n    next: 7"],
    ["one-letter prefix", "W", "capability: widget-parsing\n    next: 7"],
    ["non-string capability", "WID", "capability: 7\n    next: 7"],
    ["zero next", "WID", "capability: widget-parsing\n    next: 0"],
    ["negative next", "WID", "capability: widget-parsing\n    next: -1"],
    ["fractional next", "WID", "capability: widget-parsing\n    next: 1.5"],
    ["string next", "WID", "capability: widget-parsing\n    next: \"7\""],
    ["null next", "WID", "capability: widget-parsing\n    next: null"],
  ];
  for (const [name, prefix, entry] of cases) {
    const { failures } = parse(`prefixes:\n  ${prefix}:\n    ${entry}\nretired: []\n`);
    assert.deepEqual(
      failures,
      [
        `[ledger] openspec/spec-ids.yaml: prefix entry "${prefix}" needs a capability and a positive integer next.`,
      ],
      name,
    );
  }
});

test("LDG-003 retired must be a list and entries must have valid fields", () => {
  const notList = parse("prefixes: {}\nretired: {}\n");
  assert.deepEqual(notList.failures, ["[ledger] openspec/spec-ids.yaml has no retired list."]);

  const invalid: Array<[string, string, string]> = [
    [
      "blank reason",
      "{ id: WID-004, reason: \"   \" }",
      '[ledger] openspec/spec-ids.yaml: retired entry {"id":"WID-004","reason":"   "} needs a well-formed id and a reason.',
    ],
    [
      "non-string id",
      "{ id: 7, reason: moved }",
      '[ledger] openspec/spec-ids.yaml: retired entry {"id":7,"reason":"moved"} needs a well-formed id and a reason.',
    ],
    [
      "non-string reason",
      "{ id: WID-004, reason: 7 }",
      '[ledger] openspec/spec-ids.yaml: retired entry {"id":"WID-004","reason":7} needs a well-formed id and a reason.',
    ],
    [
      "non-string replaced_by",
      "{ id: WID-004, reason: moved, replaced_by: 7 }",
      "[ledger] openspec/spec-ids.yaml: replaced_by of WID-004 is not a well-formed identifier.",
    ],
    [
      "bracketed replaced_by",
      "{ id: WID-004, reason: moved, replaced_by: \"[RWD-002]\" }",
      "[ledger] openspec/spec-ids.yaml: replaced_by of WID-004 is not a well-formed identifier.",
    ],
  ];
  for (const [name, entry, expected] of invalid) {
    const { failures } = parse(`prefixes: {}\nretired:\n  - ${entry}\n`);
    assert.deepEqual(failures, [expected], name);
  }

  const unknown = parse(
    "prefixes: {}\nretired:\n  - id: WID-004\n    reason: moved\n    implemented-by: binding\n",
  );
  assert.deepEqual(unknown.failures, []);
  assert.equal(unknown.ledger!.retired.get("WID-4")!.fields["implemented-by"], "binding");
});

test("LDG-004.01 addPrefix preserves comments in and after an empty flow map", () => {
  const cases: Array<[string, string, string[]]> = [
    ["inside", "prefixes: { # keep inside\n}\nretired: []\n", ["# keep inside"]],
    ["trailing", "prefixes: {}  # keep after\nretired: []\n", ["# keep after"]],
    [
      "inside and trailing",
      "prefixes: { # keep inside\n}  # keep after\nretired: []\n",
      ["# keep inside", "# keep after"],
    ],
  ];
  for (const [name, text, comments] of cases) {
    const edited = addPrefix(text, "RWD", "widget-rules");
    const { failures, ledger } = parse(edited);
    assert.deepEqual(failures, [], name);
    assert.equal(ledger!.prefixes.get("RWD")!.capability, "widget-rules", name);
    let at = -1;
    for (const comment of comments) {
      assert.equal(edited.split(comment).length - 1, 1, `${name}: ${comment}`);
      const found = edited.indexOf(comment);
      assert.ok(found > at, `${name}: comment order for ${comment}`);
      at = found;
    }
    if (comments.includes("# keep after")) {
      const keyLine = edited.split("\n").find((line) => line.startsWith("prefixes:"));
      assert.ok(keyLine?.includes("# keep after"), `${name}: ${edited}`);
    }
    assert.match(edited, /retired: \[\]/, name);
  }
});

test("LDG-004.01 addRetired preserves comments in and after an empty flow list", () => {
  const cases: Array<[string, string, string[]]> = [
    ["inside", "prefixes: {}\nretired: [ # keep inside\n]\n", ["# keep inside"]],
    ["trailing", "prefixes: {}\nretired: []  # keep after\n", ["# keep after"]],
    [
      "inside and trailing",
      "prefixes: {}\nretired: [ # keep inside\n]  # keep after\n",
      ["# keep inside", "# keep after"],
    ],
  ];
  for (const [name, text, comments] of cases) {
    const edited = addRetired(text, { id: "WID-004", reason: "moved" });
    const { failures, ledger } = parse(edited);
    assert.deepEqual(failures, [], name);
    assert.equal(ledger!.retired.get("WID-4")!.reason, "moved", name);
    let at = -1;
    for (const comment of comments) {
      assert.equal(edited.split(comment).length - 1, 1, `${name}: ${comment}`);
      const found = edited.indexOf(comment);
      assert.ok(found > at, `${name}: comment order for ${comment}`);
      at = found;
    }
    if (comments.includes("# keep after")) {
      const keyLine = edited.split("\n").find((line) => line.startsWith("retired:"));
      assert.ok(keyLine?.includes("# keep after"), `${name}: ${edited}`);
    }
    assert.match(edited, /prefixes: \{\}/, name);
  }
});

test("LDG-004.01 scalar values round-trip through YAML quoting", () => {
  for (const capability of ["#widget", "null", "*alias", "a:b", "[widget]", "'quoted'"]) {
    const edited = addPrefix("prefixes: {}\nretired: []\n", "RWD", capability);
    const { failures, ledger } = parse(edited);
    assert.deepEqual(failures, [], capability);
    assert.equal(ledger!.prefixes.get("RWD")!.capability, capability);
  }
  for (const reason of ["moved # after: review", "null", "*alias", "[moved]", "'quoted'"]) {
    const edited = addRetired("prefixes: {}\nretired: []\n", {
      id: "WID-004",
      reason,
      replacedBy: "RWD-002",
    });
    const { failures, ledger } = parse(edited);
    assert.deepEqual(failures, [], reason);
    assert.equal(ledger!.retired.get("WID-4")!.reason, reason);
    assert.equal(ledger!.retired.get("WID-4")!.replacedBy, "RWD-2");
  }
});

test("LDG-004.01 addPrefix keeps the blank line before a comment that follows the last entry", () => {
  const text =
    "prefixes:\n  LHD:\n    capability: license-headers\n    next: 11\n\n# The retired identifiers.\nretired: []\n";
  const edited = addPrefix(text, "REL", "release-pipeline");
  assert.equal(
    edited,
    "prefixes:\n  LHD:\n    capability: license-headers\n    next: 11\n  REL:\n    capability: release-pipeline\n    next: 1\n\n# The retired identifiers.\nretired: []\n",
  );
});

test("LDG-004.01 addRetired keeps the blank line before a comment that follows the last item", () => {
  const text = "prefixes: {}\nretired:\n  - id: WID-001\n    reason: moved\n\n# The end.\n";
  const edited = addRetired(text, { id: "WID-002", reason: "merged" });
  assert.equal(
    edited,
    "prefixes: {}\nretired:\n  - id: WID-001\n    reason: moved\n  - id: WID-002\n    reason: merged\n\n# The end.\n",
  );
});
