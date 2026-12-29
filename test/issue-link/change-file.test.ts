// Copyright 2026 Always August, LLC.

import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { parse } from "yaml";
import { LinkError } from "../../src/issue-link/issue-field.ts";
import { listChanges, openspecYamlPath, validateChangeName, withIssueKey, writeIssueKey } from "../../src/issue-link/change-file.ts";

const REF = "cairn-proofs/x#5";

/** Replace PATH for one test, then restore it. */
function onlyOnPath(t: TestContext, dir: string) {
  const previous = process.env["PATH"];
  process.env["PATH"] = dir;
  t.after(() => {
    if (previous === undefined) delete process.env["PATH"];
    else process.env["PATH"] = previous;
  });
}

/** A temporary folder with an executable `openspec` script. */
async function fakeOpenspec(script: string): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "oil-openspec-"));
  await writeFile(join(dir, "openspec"), `#!/bin/sh\n${script}\n`, { mode: 0o755 });
  return dir;
}

test("LNK-001.01 withIssueKey appends the key, double-quoted, when absent", () => {
  assert.equal(
    withIssueKey("schema: spec-driven\ncreated: 2026-11-12\n", REF),
    'schema: spec-driven\ncreated: 2026-11-12\nx-github-issue: "cairn-proofs/x#5"\n',
  );
});

test("withIssueKey handles a missing trailing newline and an empty file", () => {
  assert.equal(withIssueKey("schema: a", REF), 'schema: a\nx-github-issue: "cairn-proofs/x#5"\n');
  assert.equal(withIssueKey("", REF), 'x-github-issue: "cairn-proofs/x#5"\n');
});

test("withIssueKey replaces in place and keeps comments", () => {
  assert.equal(
    withIssueKey("# note\nx-github-issue: 1\nschema: a\n", REF),
    '# note\nx-github-issue: "cairn-proofs/x#5"\nschema: a\n',
  );
});

test("withIssueKey is idempotent, and leaves an equal unquoted value untouched", () => {
  const once = withIssueKey("schema: a\n", REF);
  assert.equal(withIssueKey(once, REF), once);
  const plain = "schema: a\nx-github-issue: cairn-proofs/x#5\n";
  assert.equal(withIssueKey(plain, REF), plain);
});

test("the stored value reads back as the exact slug", () => {
  assert.equal(parse(withIssueKey("schema: a\n", REF))["x-github-issue"], REF);
});

test("withIssueKey rejects invalid YAML", () => {
  assert.throws(() => withIssueKey("a: [1,\nb: }", REF), LinkError);
});

test("change names that could escape the changes directory are rejected", () => {
  for (const bad of ["../x", "a/b", "A", "", "-a", "a--b"]) {
    assert.throws(() => validateChangeName(bad), LinkError, bad);
  }
});

test("openspecYamlPath resolves under the root the CLI reports", async () => {
  const list = async () => ({ root: "/p", names: ["add-x"] });
  assert.equal(await openspecYamlPath("/anywhere", "add-x", list), "/p/openspec/changes/add-x/.openspec.yaml");
});

test("openspecYamlPath rejects a change that is not active", async () => {
  const list = async () => ({ root: "/p", names: ["other"] });
  await assert.rejects(openspecYamlPath("/anywhere", "add-x", list), /not an active OpenSpec change/);
});

test("listChanges reads the active changes and root from openspec list --json", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "oil-list-"));
  const payload = JSON.stringify({ changes: [{ name: "add-x" }], root: { path: dir } });
  onlyOnPath(t, await fakeOpenspec(`printf '%s' '${payload}'`));
  assert.deepEqual(await listChanges(dir), { root: dir, names: ["add-x"] });
});

test("listChanges reports an openspec CLI that is not on PATH", async (t) => {
  const empty = await mkdtemp(join(tmpdir(), "oil-empty-path-"));
  onlyOnPath(t, empty);
  await assert.rejects(listChanges(empty), (error: Error) => {
    assert.ok(error instanceof LinkError);
    assert.match(error.message, /the openspec CLI is not on PATH/);
    return true;
  });
});

test("listChanges reports a failing openspec CLI", async (t) => {
  const dir = await fakeOpenspec("exit 3");
  onlyOnPath(t, dir);
  await assert.rejects(listChanges(dir), (error: Error) => {
    assert.ok(error instanceof LinkError);
    assert.match(error.message, new RegExp(`openspec list --json failed in ${dir}`));
    return true;
  });
});

test("writeIssueKey edits the file, and fails on a missing one", async () => {
  const dir = await mkdtemp(join(tmpdir(), "oil-"));
  const file = join(dir, "c", ".openspec.yaml");
  await mkdir(join(dir, "c"));
  await writeFile(file, "schema: spec-driven\n");
  await writeIssueKey(file, "cairn-proofs/x#12");
  assert.equal(await readFile(file, "utf8"), 'schema: spec-driven\nx-github-issue: "cairn-proofs/x#12"\n');
  await assert.rejects(writeIssueKey(join(dir, "none.yaml"), REF), LinkError);
});
