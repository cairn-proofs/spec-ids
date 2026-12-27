/**
 * Tests for the identifier grammar: heading forms, equivalence, code exclusion and
 * linear-time parsing.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";

import { anchors, headingText, LINK, REQUIREMENT_MARKER, withoutCode } from "../src/markdown.ts";
import { canonical, CITATION, parseLedger, parseSpec, render } from "../src/index.ts";

const FILE = "openspec/specs/widget-parsing/spec.md";

const parse = (text: string) => parseSpec(FILE, text);
const requirement = (text: string) => `### Requirement: ${text}\n`;
const scenario = (text: string) => `#### Scenario: ${text}\n`;

test("IDG-001.01 bare requirement identifier", () => {
  const { headings, bad } = parse(requirement("PRS-001 Parse a document"));
  assert.deepEqual(bad, []);
  assert.equal(headings[0].id, "PRS-1");
  assert.equal(headings[0].prefix, "PRS");
});

test("IDG-001.02 bracketed requirement identifier", () => {
  const { headings, bad } = parse(requirement("[ENCRYPT-001] TLS 1.2+ for all data in transit"));
  assert.deepEqual(bad, []);
  assert.equal(headings[0].id, "ENCRYPT-1");
  assert.equal(headings[0].prefix, "ENCRYPT");
});

test("IDG-001.03 requirement heading without an identifier", () => {
  const { bad } = parse(requirement("Widget key form"));
  assert.deepEqual(bad, [
    `[requirement-id] ${FILE}: requirement heading "Widget key form" has no well-formed identifier.`,
  ]);
});

test("IDG-001.04 requirement number with fewer than three digits", () => {
  const { bad } = parse(requirement("WID-2 Widget key form"));
  assert.match(bad[0], /^\[requirement-id\]/);
  assert.match(bad[0], /"WID-2 Widget key form"/);
});

test("IDG-001.05 prefix of one letter", () => {
  const { bad } = parse(requirement("W-001 Widget key form"));
  assert.match(bad[0], /^\[requirement-id\]/);
  assert.match(bad[0], /"W-001 Widget key form"/);
});

test("IDG-001.06 requirement number with four digits", () => {
  const { headings, bad } = parse(requirement("WID-1000 Widget key form"));
  assert.deepEqual(bad, []);
  assert.equal(headings[0].id, "WID-1000");
});

test("IDG-001.07 requirement number zero", () => {
  const { headings, bad } = parse(requirement("WID-000 Widget key form"));
  assert.deepEqual(bad, []);
  assert.equal(headings[0].id, "WID-0");
});

test("IDG-002.01 bare scenario identifier", () => {
  const { headings, bad } = parse(
    requirement("WID-002 Widget key form") + scenario("WID-002.01 Valid key"),
  );
  assert.deepEqual(bad, []);
  assert.equal(headings[1].id, "WID-2.1");
});

test("IDG-002.02 bracketed scenario identifier", () => {
  const { headings, bad } = parse(
    requirement("[ENCRYPT-001] TLS") + scenario("[ENCRYPT-001.01] Producer push over TLS"),
  );
  assert.deepEqual(bad, []);
  assert.equal(headings[1].id, "ENCRYPT-1.1");
});

test("IDG-002.03 scenario number with one digit", () => {
  const { bad } = parse(requirement("WID-002 Widget key form") + scenario("WID-002.1 Valid key"));
  assert.match(bad[0], /^\[scenario-id\]/);
  assert.match(bad[0], /"WID-002.1 Valid key"/);
});

test("IDG-002.04 scenario number with an extra leading zero", () => {
  const { bad } = parse(requirement("WID-002 Widget key form") + scenario("WID-002.001 Valid key"));
  assert.match(bad[0], /^\[scenario-id\]/);
  assert.match(bad[0], /"WID-002.001 Valid key"/);
});

test("IDG-002.05 scenario number with three digits", () => {
  const { bad } = parse(requirement("WID-002 Widget key form") + scenario("WID-002.100 Valid key"));
  assert.deepEqual(bad, []);
});

test("IDG-002.06 scenario number zero", () => {
  const { bad } = parse(requirement("WID-002 Widget key form") + scenario("WID-002.00 Valid key"));
  assert.deepEqual(bad, []);
});

test("IDG-003.01 scenario under another requirement", () => {
  const { bad } = parse(requirement("WID-002 Widget key form") + scenario("WID-003.02 Misplaced"));
  assert.match(bad[0], /^\[scenario-parent\]/);
  assert.match(bad[0], /"WID-003.02 Misplaced" is under WID-002/);
});

test("IDG-003.02 scenario above all requirements", () => {
  const { bad } = parse(scenario("WID-001.01 Missing key"));
  assert.match(bad[0], /^\[scenario-parent\]/);
  assert.match(bad[0], /is under no identified requirement/);
});

test("IDG-004 equivalent identifiers and published form", () => {
  assert.equal(canonical("WID-2"), canonical("WID-002"));
  assert.equal(render(canonical("WID-2")!), "WID-002");
  assert.equal(render(canonical("WID-2.1")!), "WID-002.01");
  assert.equal(canonical("[WID-002]"), undefined);
});

test("IDG-004.02 bracketed identifier in the ledger", () => {
  const failures: string[] = [];
  parseLedger("prefixes: {}\nretired:\n  - { id: \"[WID-004]\", reason: moved }\n", failures);
  assert.deepEqual(failures, [
    '[ledger] openspec/spec-ids.yaml: retired entry {"id":"[WID-004]","reason":"moved"} needs a well-formed id and a reason.',
  ]);
});

test("IDG-005.01 heading in a fenced code block is not spec text", () => {
  const { headings, bad } = parse("```\n### Requirement: Example\n```\n");
  assert.deepEqual(headings, []);
  assert.deepEqual(bad, []);
});

test("IDG-006.01 hostile lines parse in linear time", () => {
  const start = performance.now();
  const heading = `${REQUIREMENT_MARKER}${" ".repeat(100000)}\r`;
  parse(heading);
  assert.equal(headingText(heading, REQUIREMENT_MARKER), "");
  anchors(`# ${"a".repeat(100000)} ${" ".repeat(100000)}###`);
  withoutCode(` ${"`x`".repeat(50000)} `);
  for (const _ of "](".repeat(50000).matchAll(LINK)) void _;
  for (const _ of "[WID-099]".repeat(10000).matchAll(CITATION)) void _;
  assert.ok(performance.now() - start < 1000, "hostile lines took at least one second");
});

test("each fixture heading parses with no heading failure", () => {
  const dir = path.join(import.meta.dirname, "fixtures", "headings");
  for (const name of fs.readdirSync(dir).sort()) {
    const lines = fs.readFileSync(path.join(dir, name), "utf8").split("\n").slice(1);
    for (const line of lines) {
      if (line.startsWith("### Requirement:")) {
        assert.deepEqual(parse(line).bad, [], `${name}: ${line}`);
      } else if (line.startsWith("#### Scenario:")) {
        const m = /^#### Scenario: (\[?)([A-Z]{2,}-\d+)\.\d+/.exec(line);
        assert.ok(m, `${name}: cannot read scenario ${line}`);
        const id = m[2];
        const requirementLine = `### Requirement: ${m[1] ? `[${id}]` : id} Fixture`;
        assert.deepEqual(parse(`${requirementLine}\n${line}`).bad, [], `${name}: ${line}`);
      }
    }
  }
});

test("fixture line counts match the checkouts", () => {
  const expected: Record<string, number> = {
    "cairn-proofs.txt": 748,
    "oscal-bindings-go.txt": 617,
    "oscal-bindings-rust.txt": 48,
    "oscal-bindings-specs.txt": 1282,
    "oscal-bindings-typescript.txt": 0,
    "OscalPythonBindings.txt": 303,
  };
  const dir = path.join(import.meta.dirname, "fixtures", "headings");
  for (const [name, count] of Object.entries(expected)) {
    const lines = fs.readFileSync(path.join(dir, name), "utf8").split("\n");
    assert.equal(lines.filter((line) => line !== "").length - 1, count, name);
  }
});

test("IDG-001 and IDG-002 require a space and non-space after the identifier", () => {
  for (const text of ["WID-001", "[WID-001]TLS", "WID-001  TLS", "[WID-001 TLS", "WID-001\tTLS", "WID-001 "]) {
    const { bad } = parse(requirement(text));
    assert.ok(
      bad.some((line) => line.startsWith("[requirement-id]")),
      `${JSON.stringify(text)}: ${JSON.stringify(bad)}`,
    );
  }
  const valid = parse(requirement("WID-001 TLS"));
  assert.deepEqual(valid.bad, []);
  assert.equal(valid.headings[0].id, "WID-1");

  for (const text of ["WID-002.01", "[WID-002.01]Valid", "WID-002.01  Valid"]) {
    const { bad } = parse(requirement("WID-002 Widget") + scenario(text));
    assert.ok(
      bad.some((line) => line.startsWith("[scenario-id]")),
      `${JSON.stringify(text)}: ${JSON.stringify(bad)}`,
    );
  }
});

test("IDG-003 bracketed and bare forms compare by canonical identifier", () => {
  const bareParent = parse(
    requirement("WID-002 Widget key form") + scenario("[WID-002.01] Valid key"),
  );
  assert.deepEqual(bareParent.bad, []);
  assert.equal(bareParent.headings[1].id, "WID-2.1");

  const bracketedParent = parse(
    requirement("[WID-002] Widget key form") + scenario("WID-002.01 Valid key"),
  );
  assert.deepEqual(bracketedParent.bad, []);
  assert.equal(bracketedParent.headings[1].id, "WID-2.1");
});

test("IDG-005 tilde fences exclude headings", () => {
  const { headings, bad } = parse("~~~\n### Requirement: Example\n~~~\n");
  assert.deepEqual(headings, []);
  assert.deepEqual(bad, []);
});
