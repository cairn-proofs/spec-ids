# Tasks

The source is `/Users/dfk/workplace/cairn-proofs/cairn-commons/tools/openspec-issue-link/` at
commit `aba3905`. In each moved file, change `// Copyright 2026 Always August, LLC. All rights
reserved.` to `// Copyright 2026 Always August, LLC.` ([design decision 1](design.md#1-folder-layout-and-module-names)).

## 1. Modules without a change of behavior

- [x] 1.1 Copy `issue-field.ts`, `issue-ref.ts`, `lookup.ts`, `sync.ts` and `token.ts` to
  `src/issue-link/`, and `openspec-change.ts` to `src/issue-link/change-file.ts`. Change each
  import of `./openspec-change.ts` to `./change-file.ts`. Verify that
  `grep -rn "openspec-change\|All rights reserved" src/issue-link` prints nothing.
- [x] 1.2 Copy `issue-field.test.ts`, `issue-ref.test.ts`, `lookup.test.ts` and `token.test.ts`
  to `test/issue-link/`, and `openspec-change.test.ts` to `test/issue-link/change-file.test.ts`.
  Change the imports to `../../src/issue-link/<module>.ts`. Rename "withIssueKey appends the key,
  double-quoted, when absent" to start with `LNK-001.01` and "GH_TOKEN wins over GITHUB_TOKEN and
  gh" to start with `LNK-008.01`. Verify that `node --test test/issue-link/issue-field.test.ts
  test/issue-link/issue-ref.test.ts test/issue-link/lookup.test.ts test/issue-link/token.test.ts
  test/issue-link/change-file.test.ts` passes 34 tests.

## 2. HTTP client on fetch

- [x] 2.1 Create `src/issue-link/github.ts` with `githubRequest` as
  [design decision 4](design.md#4-http-client-on-fetch) states. Create
  `test/issue-link/github.test.ts` with the unit tests of
  [design decision 8, item 5](design.md#8-tests), except the test through `run`. Verify that
  `node --test test/issue-link/github.test.ts` passes.

## 3. Field ID source

- [x] 3.1 Create `src/issue-link/field-id.ts` with `FIELD_KEY` and `resolveFieldId` as
  [design decision 5](design.md#5-field-id-source) states. Create
  `test/issue-link/field-id.test.ts` with the unit tests of
  [design decision 8, item 4](design.md#8-tests). Verify that
  `node --test test/issue-link/field-id.test.ts` passes.

## 4. Command

- [x] 4.1 Copy `cli.ts` to `src/issue-link/run.ts` with the edits of
  [design decision 3](design.md#3-changes-to-runts). Create `src/issue-link/main.ts` as
  [design decision 2](design.md#2-entry-point) states. Add
  `"openspec-issue-link": "./dist/issue-link/main.js"` to `bin` in `package.json`, after
  `spec-ids`. Verify that `grep -rn "octokit\|import.meta.main\|DEFAULT_FIELD_ID" src` prints
  nothing.
- [x] 4.2 Copy `cli.test.ts` to `test/issue-link/run.test.ts` and `sync.test.ts` to
  `test/issue-link/sync.test.ts`, with the import and `project()` edits of
  [design decision 8, items 1 and 2](design.md#8-tests). Rename the tests that the table of
  decision 8 names for `LNK-002.01`, `LNK-002.02`, `LNK-003.01`, `LNK-005.01`, `LNK-005.02`,
  `LNK-006.01`, `LNK-006.02`, `LNK-007.01` and `LNK-007.02`. Verify that
  `node --test test/issue-link/run.test.ts test/issue-link/sync.test.ts` passes 19 tests.
- [x] 4.3 Add the tests `LNK-004.01`, `LNK-004.02` and `LNK-004.03` of the table of
  [design decision 8](design.md#8-tests) to `test/issue-link/field-id.test.ts`, and the test
  through `run` with a 403 answer to `test/issue-link/github.test.ts`, with `LNK-009.01` at the
  start of its name. Add the test `LNK-010.02` to `test/issue-link/run.test.ts`. Create
  `test/issue-link/main.test.ts` with the three process tests of decision 8, item 6. Name the
  `set 12` test with `PKG-001.02` and the `--bogus` test with `LNK-010.01` at the start. Verify that
  `node --test 'test/issue-link/*.test.ts'` passes, and that
  `grep -rhoE "^test\(\"(LNK|PKG)-[0-9]{3}\.[0-9]{2}" test/issue-link | sort -u | wc -l`
  prints 18.
- [x] 4.4 Verify that `npm run typecheck`, `npm run lint`, `npm run sast` and `npm run build`
  each exit with status 0, that `dist/issue-link/main.js` exists and starts with
  `#!/usr/bin/env node`, and that `node --test test/package.test.ts` passes. The last check shows
  that the module boundaries of `spec-ids` hold ([PKG-003], [PKG-004]).

## 5. Documentation

- [x] 5.1 In `README.md`:
  1. Change the sentence below the badges, the `description` of `package.json` and the line 3 of
     `AGENTS.md` to `Create and manage identifiers for requirements and scenarios in OpenSpec
     projects, and link GitHub issues to OpenSpec changes`, with a final period in `README.md`.
  2. In `## Install`, state that the install gives the `spec-ids` and `openspec-issue-link`
     commands. In `### Install with mise`, state that mise puts both commands on the `PATH`.
  3. Add a section `## openspec-issue-link` after `## Commands`. It states the two records
     ([LNK-001]), the key `x-github-issue-field` of `openspec/config.yaml` with an example and
     the `--field-id` override ([LNK-004]), the subcommands and the issue forms, the token order
     ([LNK-008]), the exit statuses 0, 1, 2 and 70, and that `openspec` must be on the `PATH`.
  Verify that `grep -n "x-github-issue-field\|openspec-issue-link" README.md` shows the new
  section and the install sentences, and that `jq -r .description package.json` and
  `sed -n 3p AGENTS.md` print the new sentence.
- [x] 5.2 In `DEVELOPING.md`, change the sentence about the tests that need a process so that it
  also names `node src/issue-link/main.ts`. Verify with `grep -n "src/issue-link/main.ts"
  DEVELOPING.md`.
- [x] 5.3 Run `gh repo edit cairn-proofs/spec-ids --description "Create and manage identifiers
  for requirements and scenarios in OpenSpec projects, and link GitHub issues to OpenSpec
  changes"`. Verify that `GH_PAGER=cat gh repo view cairn-proofs/spec-ids --json description`
  prints the new sentence.

- [x] 5.4 Add the line `x-github-issue-field: 51495396` to `openspec/config.yaml`. Verify with
  `grep -n x-github-issue-field openspec/config.yaml` and with
  `openspec validate openspec-issue-link --strict`.

## 6. Package verification

- [x] 6.1 Verify that `jq -c .dependencies package.json` prints
  `{"github-slugger":"2.0.0","yaml":"2.9.1"}`.
- [x] 6.2 Run `npm pack --pack-destination <tmp>` and `npm install <tmp>/<file>.tgz` in an empty
  folder `<tmp2>` from `mktemp -d`. The release workflow builds its file with the same
  `npm pack`, so this file has the content of a release file. In `<tmp2>`, verify that
  `mise exec node@22.20.0 -- node_modules/.bin/spec-ids --version` writes the version of
  `package.json`, and that `mise exec node@22.20.0 -- node_modules/.bin/openspec-issue-link set
  12` writes the usage on standard error and exits with status 2 ([PKG-001.02]).
- [x] 6.3 Verify that `mise exec node@22.20.0 -- node --test 'test/issue-link/*.test.ts'` passes
  in the repository root.
- [x] 6.4 Run `openspec validate openspec-issue-link --strict` and `node src/cli/main.ts check`.
  Verify that the first reports the change as valid and the second writes `spec identifiers: ok`.

## Workflow follow-up

- At archive, run `spec-ids prefix add LNK --capability issue-link` before the sync of the
  delta. The sync creates `openspec/specs/issue-link/spec.md` with LNK-001 to LNK-010 and edits
  PKG-001 and PKG-004 in `openspec/specs/package-distribution/spec.md`. `spec-ids sync` then raises
  `next` of `LNK` to 11. `next` of `PKG` stays 7, because the change adds no `PKG` requirement.
