// Copyright 2026 Always August, LLC.

import assert from "node:assert/strict";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { LinkError, type Request } from "../../src/issue-link/issue-field.ts";
import { run } from "../../src/issue-link/run.ts";
import { FIELD_KEY, resolveFieldId } from "../../src/issue-link/field-id.ts";

/** A temporary project with an optional openspec/config.yaml. */
async function project(config?: string) {
  const root = await mkdtemp(join(tmpdir(), "oil-field-id-"));
  if (config !== undefined) {
    await mkdir(join(root, "openspec"), { recursive: true });
    await writeFile(join(root, "openspec", "config.yaml"), config);
  }
  return root;
}

test("a valid --field-id wins without reading a config file", async () => {
  assert.equal(await resolveFieldId("/does/not/exist", "51495396"), 51495396);
});

test("a malformed --field-id is rejected", async () => {
  for (const option of ["0", "abc", ""]) {
    await assert.rejects(resolveFieldId("/does/not/exist", option), (error: Error) => {
      assert.ok(error instanceof LinkError);
      assert.equal(error.message, `invalid --field-id "${option}": use a positive integer`);
      return true;
    });
  }
});

test("the config value is read from the project", async () => {
  const root = await project("x-github-issue-field: 51495396\n");
  assert.equal(await resolveFieldId(root, undefined), 51495396);
});

test("the config file is found in a parent folder", async () => {
  const root = await project("x-github-issue-field: 7\n");
  const nested = join(root, "one", "two");
  await mkdir(nested, { recursive: true });
  assert.equal(await resolveFieldId(nested, undefined), 7);
});

test("a missing key names the config file and the option", async () => {
  const root = await project("schema: spec-driven\n");
  await assert.rejects(resolveFieldId(root, undefined), (error: Error) => {
    assert.ok(error instanceof LinkError);
    assert.match(error.message, new RegExp(FIELD_KEY));
    assert.match(error.message, /openspec\/config\.yaml/);
    assert.match(error.message, /--field-id/);
    return true;
  });
});

test("a quoted field ID is rejected with its source and value", async () => {
  const root = await project('x-github-issue-field: "51495396"\n');
  await assert.rejects(resolveFieldId(root, undefined), (error: Error) => {
    assert.ok(error instanceof LinkError);
    assert.match(error.message, /openspec\/config\.yaml/);
    assert.match(error.message, /must be a positive integer, got "51495396"/);
    return true;
  });
});

test("invalid YAML names the config file", async () => {
  const root = await project("x-github-issue-field: [\n");
  await assert.rejects(resolveFieldId(root, undefined), (error: Error) => {
    assert.ok(error instanceof LinkError);
    assert.match(error.message, /openspec\/config\.yaml is not valid YAML/);
    return true;
  });
});

test("no config file gives the missing-value error", async () => {
  const root = await project();
  await assert.rejects(resolveFieldId(root, undefined), (error: Error) => {
    assert.ok(error instanceof LinkError);
    assert.equal(
      error.message,
      "no issue field ID: set x-github-issue-field in openspec/config.yaml or pass --field-id",
    );
    return true;
  });
});

test("LNK-004.01 the project config supplies the field ID of a get", async () => {
  const root = await project("x-github-issue-field: 51495396\n");
  const lines: string[] = [];
  const request: Request = async () => ({
    data: [{ issue_field_id: 51495396, value: "add-x" }],
  });
  const code = await run(["--repo", "cairn-proofs/x", "--root", root, "get", "12"], {
    request,
    stdout: (line) => lines.push(line),
  });
  assert.equal(code, 0);
  assert.deepEqual(lines, ["add-x"]);
});

test("LNK-004.02 --field-id wins over the project config", async () => {
  const root = await project("x-github-issue-field: 7\n");
  const lines: string[] = [];
  const request: Request = async () => ({
    data: [{ issue_field_id: 51495396, value: "add-x" }],
  });
  const code = await run(
    ["--repo", "cairn-proofs/x", "--root", root, "--field-id", "51495396", "get", "12"],
    { request, stdout: (line) => lines.push(line) },
  );
  assert.equal(code, 0);
  assert.deepEqual(lines, ["add-x"]);
});

test("LNK-004.03 a missing field ID stops the command before GitHub", async () => {
  const root = await project("schema: spec-driven\n");
  let calls = 0;
  const request: Request = async () => {
    calls += 1;
    return { data: [] };
  };
  await assert.rejects(
    run(["--repo", "cairn-proofs/x", "--root", root, "get", "12"], { request }),
    (error: Error) => {
      assert.ok(error instanceof LinkError);
      assert.match(error.message, new RegExp(FIELD_KEY));
      assert.match(error.message, /openspec\/config\.yaml/);
      assert.match(error.message, /--field-id/);
      return true;
    },
  );
  assert.equal(calls, 0);
});
