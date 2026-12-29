// Copyright 2026 Always August, LLC.

import assert from "node:assert/strict";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { LinkError } from "../../src/issue-link/issue-field.ts";
import { githubRequest } from "../../src/issue-link/github.ts";
import { run } from "../../src/issue-link/run.ts";

/** One intercepted fetch call. */
interface Call {
  /** The parsed request URL, including any query string. */
  url: URL;
  /** The method, headers and body passed to fetch. */
  init: RequestInit;
}

/** A fetch double that records each call and returns the supplied response. */
function fakeFetch(response: () => Response) {
  const calls: Call[] = [];
  const send = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url =
      input instanceof URL
        ? input
        : new URL(typeof input === "string" ? input : input.url);
    calls.push({ url, init: init ?? {} });
    return response();
  }) as typeof fetch;
  return { calls, send };
}

const token = async () => "secret";

test("a GET puts non-path parameters in the query string", async () => {
  const { calls, send } = fakeFetch(() => Response.json({ ok: true }));
  const request = githubRequest(token, send);
  const result = await request("GET /repos/{owner}/{repo}/issues/{issue_number}/issue-field-values", {
    owner: "cairn-proofs",
    repo: "x",
    issue_number: 12,
    per_page: 100,
  });
  assert.deepEqual(result.data, { ok: true });
  assert.equal(
    calls[0]?.url.toString(),
    "https://api.github.com/repos/cairn-proofs/x/issues/12/issue-field-values?per_page=100",
  );
});

test("a POST sends the non-path parameters as a JSON body", async () => {
  const { calls, send } = fakeFetch(() => Response.json({}));
  const request = githubRequest(token, send);
  await request("POST /repos/{owner}/{repo}/issues/{issue_number}/issue-field-values", {
    owner: "cairn-proofs",
    repo: "x",
    issue_number: 12,
    issue_field_values: [{ field_id: 7, value: "add-x" }],
  });
  const call = calls[0];
  assert.equal(call?.init.method, "POST");
  assert.deepEqual(JSON.parse(String(call?.init.body)), {
    issue_field_values: [{ field_id: 7, value: "add-x" }],
  });
  assert.equal(new Headers(call?.init.headers).get("Content-Type"), "application/json");
});

test("each call sends the accept, authorization and user-agent headers", async () => {
  const { calls, send } = fakeFetch(() => Response.json({}));
  await githubRequest(token, send)("GET /repos/{owner}/{repo}", { owner: "o", repo: "r" });
  const headers = new Headers(calls[0]?.init.headers);
  assert.equal(headers.get("Accept"), "application/vnd.github+json");
  assert.equal(headers.get("Authorization"), "Bearer secret");
  assert.equal(headers.get("User-Agent"), "openspec-issue-link");
});

test("a path value of a dot segment is rejected before the call", async () => {
  const { calls, send } = fakeFetch(() => Response.json({}));
  const request = githubRequest(token, send);
  await assert.rejects(
    request("GET /repos/{owner}/{repo}", { owner: "o", repo: ".." }),
    LinkError,
  );
  assert.deepEqual(calls, []);
});

test("an empty successful response gives null data", async () => {
  const { send } = fakeFetch(() => new Response(null, { status: 204 }));
  const result = await githubRequest(token, send)("GET /repos/{owner}/{repo}", {
    owner: "o",
    repo: "r",
  });
  assert.equal(result.data, null);
});

test("an HTTP error carries the status and the message of the response body", async () => {
  const { send } = fakeFetch(
    () =>
      new Response(JSON.stringify({ message: "Resource not accessible by integration" }), {
        status: 403,
        statusText: "Forbidden",
      }),
  );
  await assert.rejects(
    githubRequest(token, send)("GET /repos/{owner}/{repo}", { owner: "o", repo: "r" }),
    (error: Error & { status?: number }) => {
      assert.equal(error.status, 403);
      assert.equal(error.message, "Resource not accessible by integration");
      return true;
    },
  );
});

test("an HTTP error with a non-JSON body keeps the status and uses the status text", async () => {
  const { send } = fakeFetch(
    () =>
      new Response("<html>bad gateway</html>", {
        status: 502,
        statusText: "Bad Gateway",
        headers: { "Content-Type": "text/html" },
      }),
  );
  await assert.rejects(
    githubRequest(token, send)("GET /repos/{owner}/{repo}", { owner: "o", repo: "r" }),
    (error: Error & { status?: number }) => {
      assert.equal(error.status, 502);
      assert.equal(error.message, "Bad Gateway");
      return true;
    },
  );
});

test("LNK-009.01 a non-JSON GitHub error keeps the HTTP status", async () => {
  const root = await mkdtemp(join(tmpdir(), "oil-github-run-"));
  await mkdir(join(root, "openspec"), { recursive: true });
  await writeFile(join(root, "openspec", "config.yaml"), "x-github-issue-field: 51495396\n");
  const { send } = fakeFetch(
    () =>
      new Response("<html>bad gateway</html>", {
        status: 502,
        statusText: "Bad Gateway",
        headers: { "Content-Type": "text/html" },
      }),
  );
  const request = githubRequest(async () => "token", send);
  await assert.rejects(
    run(["--repo", "cairn-proofs/x", "--root", root, "set", "12", "add-x", "--no-file"], {
      request,
    }),
    (error: Error) => {
      assert.ok(error instanceof LinkError);
      assert.match(error.message, /502/);
      assert.match(error.message, /Bad Gateway/);
      return true;
    },
  );
});

test("LNK-009.01 a GitHub refusal becomes a LinkError with the HTTP status", async () => {
  const root = await mkdtemp(join(tmpdir(), "oil-github-run-"));
  await mkdir(join(root, "openspec"), { recursive: true });
  await writeFile(join(root, "openspec", "config.yaml"), "x-github-issue-field: 51495396\n");
  const { send } = fakeFetch(
    () =>
      new Response(JSON.stringify({ message: "Resource not accessible by integration" }), {
        status: 403,
        statusText: "Forbidden",
      }),
  );
  const request = githubRequest(async () => "token", send);
  await assert.rejects(
    run(["--repo", "cairn-proofs/x", "--root", root, "set", "12", "add-x", "--no-file"], {
      request,
    }),
    (error: Error) => {
      assert.ok(error instanceof LinkError);
      assert.match(error.message, /403/);
      assert.match(error.message, /Resource not accessible by integration/);
      return true;
    },
  );
});
