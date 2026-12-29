# Design

## Context

See [proposal.md, Why](proposal.md#why) for the motivation (issue #26). The source to move is
`tools/openspec-issue-link/` of cairn-commons at commit `aba3905`:

1. `src/`: `cli.ts` (161 lines), `issue-field.ts`, `issue-ref.ts`, `lookup.ts`,
   `openspec-change.ts`, `sync.ts` and `token.ts`.
2. `test/`: 7 files with 53 tests. Each test uses fakes and makes no network call.
3. Runtime dependencies: `@octokit/core` 7.0.8 and `yaml` 2.9.1. This package has `yaml` 2.9.1.

The facts of this repository that shape the design:

1. `package.json` has `"type": "module"`, `bin.spec-ids` = `./dist/cli/main.js`, and `prepare`
   and `build` run `tsc -p tsconfig.build.json`, which compiles `src/**/*.ts` to `dist/`.
2. `tsconfig.json` sets `erasableSyntaxOnly` and `rewriteRelativeImportExtensions`, so the
   sources import `./x.ts` and run unchanged under Node.js type stripping.
3. `npm test` runs `node --test 'test/**/*.test.ts'`, so a test below `test/issue-link/` runs
   with no script change.
4. `test/package.test.ts` checks two rules over every file below `src/`. No module outside
   `src/cli/` has an import specifier that contains `cli`. No module has an import specifier that
   matches `/openspec/i`.
5. `src/cli/main.ts` has `#!/usr/bin/env node`, runs its code at the top level and does not use
   `import.meta.main`, which Node.js 22.20 does not have.
6. `npm run lint` runs Biome on `src/`, `scripts/` and `test/`. `npm run sast` runs Opengrep with
   `.semgrep/rules.yml`, which bans `exec`, `execSync`, a `shell` option, `eval` and a `RegExp`
   built from a variable.

A trial run of this repository's `biome lint` and `tsc --noEmit` on a copy of the cairn-commons
sources gave no warning and no error other than the import of `@octokit/core` and
`import.meta.main`. Biome reported 10 `useLiteralKeys` infos, which do not fail
`--error-on-warnings`.

## Goals / Non-Goals

**Goals:**

1. Keep the code of the subcommands as close to the cairn-commons version as the requirements
   allow, so that a reviewer can compare the two.
2. Keep `spec-ids` unchanged: its entry, its startup imports ([PKG-004]) and the library exports
   ([PKG-003]).

**Non-Goals:**

1. No export of the new modules from the main entry `src/index.ts`. The issue asks for a command,
   not a library.
2. No new behavior of the subcommands other than the field ID source and the HTTP client.

## Decisions

### 1. Folder layout and module names

The tool goes to `src/issue-link/` and its tests to `test/issue-link/`. The modules keep their
names with two renames that the boundary tests of `test/package.test.ts` dictate:

| cairn-commons | spec-ids | Reason |
|---|---|---|
| `src/cli.ts` | `src/issue-link/run.ts` | An import of `./cli.ts` fails the `cli` boundary test. |
| `src/openspec-change.ts` | `src/issue-link/change-file.ts` | An import of `./openspec-change.ts` fails the `/openspec/i` test. |
| `src/issue-field.ts`, `src/issue-ref.ts`, `src/lookup.ts`, `src/sync.ts`, `src/token.ts` | same name below `src/issue-link/` | No conflict. |
| (none) | `src/issue-link/github.ts` | The `fetch` client, decision 4. |
| (none) | `src/issue-link/field-id.ts` | The field ID source, decision 5. |
| (none) | `src/issue-link/main.ts` | The entry, decision 2. |

The test files take the same renames: `test/issue-link/run.test.ts` and
`test/issue-link/change-file.test.ts`, and the other five keep their names. The tests import
`../../src/issue-link/<module>.ts`.

In the sources and the tests, the line `// Copyright 2026 Always August, LLC. All rights
reserved.` becomes `// Copyright 2026 Always August, LLC.`. Decision of the maintainer: this is
a public repository, and its `LICENSE` grants the MIT License for the same holder, so the files
keep the copyright line without "All rights reserved".

### 2. Entry point

`src/issue-link/main.ts` is the `bin` target. It starts with `#!/usr/bin/env node` and holds
only this top-level code, which replaces the `if (import.meta.main)` block of `cli.ts`:

```ts
import process from "node:process";
import { LinkError } from "./issue-field.ts";
import { run } from "./run.ts";

try {
  process.exitCode = await run(process.argv.slice(2));
} catch (error) {
  process.stderr.write(`error: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = error instanceof LinkError ? 2 : 70;
}
```

`run.ts` exports `run(argv, deps)` and has no top-level side effect, so the tests import it as
the cairn-commons tests import `cli.ts`. `main.ts` sets `process.exitCode` instead of calling
`process.exit`, as `src/cli/main.ts` does, so standard error is flushed before the exit.

`package.json` gets `"openspec-issue-link": "./dist/issue-link/main.js"` in `bin`, after
`spec-ids`. `tsc` keeps the `#!` line, and npm sets the execute bit on each `bin` file at the
install. No other build change is necessary, because `tsconfig.build.json` already compiles
`src/**/*.ts`.

The alternative of one entry for both commands, with a dispatch on `process.argv[1]`, was
rejected: npm links each `bin` name to its own file, and a second file keeps the `spec-ids`
entry and its startup test ([PKG-004]) unchanged.

### 3. Changes to `run.ts`

`run.ts` is `cli.ts` with these edits and no others:

1. The import of `@octokit/core` and `octokitRequest()` go. `githubRequest(resolveToken)` of
   decision 4 replaces each `octokitRequest()` call.
2. `DEFAULT_FIELD_ID` goes. Line 107 and line 108 become
   `const fieldId = await resolveFieldId(root, values["field-id"]);` of decision 5. The call
   stays at the same place: after the usage check and the `issue` subcommand, before any other
   work. Thus `issue` reads no field ID, and `get`, `set` and `sync` fail before a file read or a
   GitHub call when no field ID exists ([LNK-004]).
3. The `if (import.meta.main)` block goes to `main.ts` (decision 2).
4. The usage text names `--field-id n` as it does now. The imports name `./change-file.ts`.
5. The bracket accesses that Biome reports as `useLiteralKeys` (`groups["slug"]`,
   `env["GH_TOKEN"]` and the like) stay. They are infos, and the goal is a small diff.

### 4. HTTP client on `fetch`

`src/issue-link/github.ts` exports one function:

```ts
export function githubRequest(
  token: () => Promise<string>,
  send: typeof fetch = fetch,
): Request;
```

`Request` is the type of `issue-field.ts`, imported as `type Request as GitHubRequest` because
the global `Request` of `fetch` has the same name. The returned function does this for each call
`(route, params)`:

1. It splits `route` at the first space into the method and the path template. It replaces each
   `{name}` in the template with `encodeURIComponent(String(params[name]))`. It throws a
   `LinkError` when a path value is missing, empty, `.` or `..`, because `new URL` resolves a
   `..` segment to another API path.
2. It builds the URL on the fixed base `https://api.github.com` ([LNK-008]). For `GET`, the
   parameters that are not in the path become the query string. For `POST`, they become the JSON
   body, with `Content-Type: application/json`.
3. It calls `token()` once per returned function and keeps the result, as `octokitRequest()` did.
   A missing token is a `LinkError` from `resolveToken`.
4. It sends the headers `Accept: application/vnd.github+json`, `Authorization: Bearer <token>`
   and `User-Agent: openspec-issue-link`. GitHub rejects a call without a `User-Agent`. It sends no
   `X-GitHub-Api-Version`, as `@octokit/core` did not, so the API version of each endpoint stays
   the same.
5. For a status of 200 to 299, it returns `{ data }`. `data` is the parsed JSON body, or `null`
   when the body is empty (for example 204).
6. For another status, it throws an `Error` whose `message` is the `message` field of the JSON
   body, or else the status text, and whose `status` is the HTTP status. `IssueField.#call`
   already turns such an error into the `LinkError` `<route> (<owner>/<repo>#<n>): <status>
   <message>` ([LNK-009]).
7. A rejected `fetch` (DNS, TLS or connection failure) propagates. `IssueField.#call` turns it
   into a `LinkError` without a status, as it did for Octokit.

The function does not follow pagination. `IssueField.get` asks for `per_page: 100`, as now. It
sets no timeout, as `@octokit/core` set none.

Writing a small wrapper was chosen over a different library or over `gh api`. A library is a new
runtime dependency, which the issue excludes. A `gh api` call makes `gh` a hard requirement,
while the token order of [LNK-008] makes `gh` optional.

### 5. Field ID source

`src/issue-link/field-id.ts` exports:

```ts
export const FIELD_KEY = "x-github-issue-field";
export async function resolveFieldId(root: string, option: string | undefined): Promise<number>;
```

Decision of the maintainer for issue #26: the project sets the field ID in the top-level key
`x-github-issue-field` of `openspec/config.yaml`, `--field-id` overrides it, and no default
exists. The rules, in order:

1. When `option` is not `undefined`, it must match `/^[1-9][0-9]*$/` and give a safe integer.
   The function returns that number and reads no file. Otherwise it throws the `LinkError`
   `invalid --field-id "<option>": use a positive integer`.
2. Otherwise the function looks for `openspec/config.yaml` in `root`, then in each parent folder
   up to the file system root, and takes the first file that exists. The search goes up because
   OpenSpec also finds the nearest `openspec/` folder, so a run in a subfolder of a project
   finds the same project as `openspec list` does.
3. When no file exists, or the file has no key `x-github-issue-field`, it throws the `LinkError`
   `no issue field ID: set x-github-issue-field in openspec/config.yaml or pass --field-id`. When
   a file exists, the message names its path instead of `openspec/config.yaml`.
4. The function parses the file with `parseDocument` of `yaml`, as `change-file.ts` does. A
   parse error is the `LinkError` `<path> is not valid YAML: <first error>`. A read error other
   than `ENOENT` propagates and gives exit status 70.
5. The value must be a YAML integer: a `number` that is a safe integer above 0. A quoted string
   such as `"51495396"` or a float is the `LinkError`
   `<path>: x-github-issue-field must be a positive integer, got <JSON of the value>`.

Only `config.yaml` is read, not `config.yml`, because the decision names `config.yaml`. The
field ID is an organization value, but each project repeats it. The decision accepts that cost.

### 6. Error handling summary

The table lists each operation that can fail. "Usage" means the `run` function returns 2 after it
writes the usage. Each `LinkError` reaches `main.ts`, which writes `error: <message>` and exits
with status 2. Each other error exits with status 70. The tool writes no other log.

| Operation | Failure | Result |
|---|---|---|
| Argument parse | Missing or extra argument, both or neither of `--issue` and `--change` | Usage, status 2 |
| Argument parse | Unknown option, or an option without a value | `parseArgs` throws `TypeError`, status 70, as in cairn-commons ([LNK-010]). Decision: the subcommands keep the cairn-commons behavior (Non-Goal 2, proposal item 4), so this is a spec change only |
| `parseIssueRef` | Text that is not a number, slug or issue URL | `LinkError`, status 2 |
| `resolveRepo` | `--repo` differs from the slug, or no `origin` slug | `LinkError`, status 2 |
| `resolveFieldId` | Decision 5, rules 1, 3, 4 and 5 | `LinkError`, status 2 |
| `listChanges` | `openspec` not on `PATH`, or a failed `openspec list --json` | `LinkError`, status 2 |
| `openspecYamlPath` | Malformed or inactive change name | `LinkError`, status 2 |
| `readIssueKey`, `writeIssueKey` | Missing file, invalid YAML | `LinkError`, status 2 |
| `resolveToken` | No token | `LinkError`, status 2 |
| `githubRequest` | Bad path value, HTTP status not 2xx, rejected `fetch` | `LinkError` through `IssueField.#call`, status 2 |
| `get`, `issue` | Record does not exist | Message without `error:`, status 1 ([LNK-006]) |
| `sync` | Missing source record, conflict | `LinkError`, status 2 |
| Any | Other error, for example `EACCES` on a read | Status 70 |

`set` writes the field record and then the file record. When the file write fails after the
field write, the field record stays, and `sync --issue` fills the file record later. This is the
cairn-commons behavior.

### 7. Invariants and their owners

1. The file record is always `owner/repo#number`: `formatIssueRef` builds the only value that
   `writeIssueKey` gets. `issueForChange` rejects any other value on read.
2. A change name cannot leave `openspec/changes/`: `validateChangeName` runs in
   `openspecYamlPath` before the path join, and `set` calls it before any GitHub call.
3. The token goes only to `https://api.github.com`: `githubRequest` owns the base URL and has no
   option to change it.
4. `set` does not write a field when the file record cannot follow: `run.ts` resolves the file
   path before the field write, as in cairn-commons.

### 8. Tests

The 53 tests move, with these edits:

1. The imports name `../../src/issue-link/<module>.ts`, with the renames of decision 1.
2. The `project()` helpers of `run.test.ts` and `sync.test.ts` also write
   `openspec/config.yaml` with `x-github-issue-field: 51495396`, so the tests that call `run`
   keep their field ID.
3. A test whose case is a scenario of the delta gets the scenario identifier at the start of its
   name, as the tests of this repository do. A scenario that no moved test covers gets a new test.
   The table names each one.

| Scenario | Test file | Test |
|---|---|---|
| [LNK-001.01] | `change-file.test.ts` | Rename "withIssueKey appends the key, double-quoted, when absent" |
| [LNK-002.01] | `run.test.ts` | Rename "the issue may be given as a number, a slug or a URL" |
| [LNK-002.02] | `run.test.ts` | Rename "a slug that disagrees with --repo is rejected before any remote call" |
| [LNK-003.01] | `run.test.ts` | Rename "bad usage exits 2 and prints usage" |
| [LNK-004.01] | `field-id.test.ts` | New, through `run` with the config file and no option |
| [LNK-004.02] | `field-id.test.ts` | New: config `7`, option `51495396`, the fake GitHub returns only field `51495396` |
| [LNK-004.03] | `field-id.test.ts` | New: no key, `run` rejects with a `LinkError` whose message has the three names, and the fake GitHub has no call |
| [LNK-005.01] | `run.test.ts` | Rename "set writes the field, then the yaml key" |
| [LNK-005.02] | `run.test.ts` | Rename "set fails before any remote call when the change is not active" |
| [LNK-006.01] | `run.test.ts` | Rename "get prints the value, and exits 1 when the field is unset" |
| [LNK-006.02] | `run.test.ts` | Rename "issue <change> prints the recorded slug, and exits 1 when none is recorded" |
| [LNK-007.01] | `sync.test.ts` | Rename "syncFromIssue writes the file when the change records no issue" |
| [LNK-007.02] | `sync.test.ts` | Rename "syncFromChange reports in sync, and never overwrites a different field value" |
| [LNK-008.01] | `token.test.ts` | Rename "GH_TOKEN wins over GITHUB_TOKEN and gh" |
| [LNK-009.01] | `github.test.ts` | New, the `run` test of decision 8 item 5 |
| [LNK-010.01] | `main.test.ts` | New, decision 8 item 6 |
| [LNK-010.02] | `run.test.ts` | New: `issue add-x` with an invalid `.openspec.yaml` rejects with a `LinkError` |
| [PKG-001.02] | `main.test.ts` | New, decision 8 item 6 |

4. `test/issue-link/field-id.test.ts` also has unit tests of `resolveFieldId` for each rule of
   decision 5: a malformed option (`0`, `abc`, empty), a config file in a parent folder of
   `root`, a quoted value, invalid YAML, and no file at all. Each uses a folder from `mkdtemp`.
5. `test/issue-link/github.test.ts` has unit tests of `githubRequest` with a fake `send`. They
   check the URL and query of a `GET`, the JSON body of a `POST`, the three headers, a `..` path
   value, a 204 response, and an error with status 403 and the body message. One test runs
   `run` with `githubRequest` and a fake `send` that answers 403, and checks that `run` rejects
   with a `LinkError` whose message has `403`.
6. `test/issue-link/main.test.ts` spawns `node src/issue-link/main.ts` with `spawnSync`, as
   `test/cli.test.ts` spawns `src/cli/main.ts`. `set 12` gives the usage on standard error and
   status 2 ([PKG-001.02]). `get abc --repo o/r --field-id 1` gives one line that starts with
   `error:` and status 2, with no network. `get 12 --bogus --field-id 1` gives a line that starts
   with `error:` and status 70 ([LNK-010.01]). [LNK-009.01] needs a 403 from GitHub, so its test is
   the `run` test of item 5, and `main.test.ts` covers the `error:` line and the status mapping.

Unit tests cover each module with fakes. `main.test.ts` is the only process test. No test calls
GitHub. A manual check of the packed tarball on Node.js 22.20 covers the installation (tasks).

## Risks / Trade-offs

1. [An unknown top-level key in `openspec/config.yaml` can become an error in a later OpenSpec
   release.] → OpenSpec 2.4.2 accepts the key in `openspec validate` and `openspec status`, as a
   trial run on a copy of this repository showed. The `x-` prefix marks it as an extension.
2. [`fetch` behaves differently from Octokit on an edge case, for example a redirect.] → `fetch`
   follows redirects, as Octokit does. Unit tests check the request shape. The only endpoints are
   the two issue field value routes.
3. [The tests run on the mise Node.js 26.13.0, not on 22.20.] → A task runs the tests of
   `test/issue-link/` and the packed command with Node.js 22.20.0 through `mise exec`.
4. [A project that has no `x-github-issue-field` key stops working after an upgrade from the
   cairn-commons version.] → The error message names the key, the file and `--field-id`. The
   README states the key.

## Migration Plan

The cairn-commons copy stays until separate issues in cairn-commons and `cairn-proofs/openspec`
remove it (issue #26, out of scope). A project that moves to this package adds the
`x-github-issue-field` key to `openspec/config.yaml`. Without the key, the `link-issue` action of
the `cairn-spec-driven` preset (`openspec-issue-link set <issue> <change>`, no `--field-id`) exits
with status 2 and the change is not linked. This repository gets the key in task 5.4. The
follow-up issues in cairn-commons and `cairn-proofs/openspec` tell each project to set the key
before they remove the old tool. Rollback is the removal of the `bin` entry
and of `src/issue-link/`. No data changes: both records keep their format.

## Review Findings

1. Unknown option (status 70 against status 2 for a malformed argument): the spec follows the
   design. LNK-010 states status 70, because the proposal and Non-Goal 2 keep the behavior of the
   cairn-commons version. A later change can move it to status 2.
2. Field ID in this repository: task 5.4 adds the key. The Migration Plan names the owner.
3. Local failures with status 2: LNK-010.
4. LNK-004: an invalid value names its source, and a missing value names the key, the file and the
   option. The messages of decision 5 already do this.
5. "One line": LNK-009 now requires a line that starts with `error: `.
6. PKG-004: the delta modifies it to name the `spec-ids` entry. Its scenario is unchanged.
