# Tasks

## 1. Help after a command

- [x] 1.1 In `src/cli/main.ts`, add the helper `writeUsage` and the `--help` check of
  [design decision 1](design.md#1-look-for---help-before-the-command-lookup-and-before-parseargs),
  and change the module comment as [design decision 5](design.md#5-documentation) item 1 states.
  In the repository root, verify that `node src/cli/main.ts new --help` and
  `node src/cli/main.ts prefix --help` each write the text of `node src/cli/main.ts --help` on
  standard output, nothing on standard error, and exit with status 0. Verify that
  `node src/cli/main.ts new -- --help` and `node src/cli/main.ts list --help` each exit with
  status 2.
- [x] 1.2 In `test/cli.test.ts`, add the tests of
  [design decision 6](design.md#6-tests) items 1 and 2. These are one test for each scenario
  [CMD-011.01] to [CMD-011.06], with the assertions that design decision 6 item 1 states for each of [the delta spec](specs/identifier-commands/spec.md) and the
  test `CMD-011 help after each command`. Verify that `node --test test/cli.test.ts` passes.
- [x] 1.3 In `test/package.test.ts`, add the test of [design decision 6](design.md#6-tests)
  item 3. Verify that `node --test test/package.test.ts` passes.

## 2. Documentation

- [x] 2.1 In `README.md`, replace the line on `--help` below `## Commands` with the text of
  [design decision 5](design.md#5-documentation) item 2. Verify that
  `grep -n 'spec-ids <command> --help' README.md` finds one line, and that
  `grep -n '^\`--help\` writes the usage' README.md` finds no line.

## 3. Static verification

- [x] 3.1 Verify that `npm run typecheck`, `npm run lint`, `npm run sast` and `npm run build` each
  exit with status 0, and that `node src/cli/main.ts check` in the repository root writes
  `spec identifiers: ok`.

## Workflow follow-up

- At archive, the sync adds CMD-011 to `openspec/specs/identifier-commands/spec.md` and raises
  `next` of `CMD` in `openspec/spec-ids.yaml` from 11 to 12.
