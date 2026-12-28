# Tasks

## 1. Library command

- [x] 1.1 Create `src/commands/init.ts` with the function `init` of
  [design decision 2](design.md#2-library-function-init), and add
  `export * from "./commands/init.ts";` to `src/index.ts` after the `check` export. Verify with
  `npm run typecheck`.
- [x] 1.2 Add the unit tests of [design, Tests item 1](design.md#tests) to
  `test/commands.test.ts`, named `CMD-010.01 project without a ledger`,
  `CMD-010.04 existing ledger` and `CMD-010.05 existing ledger with a failure`. Add `"init"` to
  the name list of the test `PKG-003.01 main entry exports every promised operation` in
  `test/package.test.ts`. Verify that `node --test test/commands.test.ts test/package.test.ts`
  passes.

## 2. Command-line command

- [x] 2.1 Add the `create` field and the exclusive write of
  [design decision 3](design.md#3-exclusive-write-in-run) to `src/cli/run.ts`. Verify that
  `node --test test/cli.test.ts` passes, which shows that the rename path of the other commands
  did not change.
- [x] 2.2 Create `src/cli/commands/init.ts`, and add the `init` entry and the usage line to
  `src/cli/main.ts`, as [design decision 4](design.md#4-command-line-entry) states. Verify that
  `node src/cli/main.ts --help` writes the `init` line after the `check` line.
- [x] 2.3 Add the integration tests of [design, Tests item 2](design.md#tests) to
  `test/cli.test.ts`. Write one test for each of CMD-010.01 to CMD-010.05, with that identifier
  at the start of its name. Write one test for `spec-ids init extra` with status 2. Write the
  create-mode write failure test and the dangling symlink test of the `EEXIST` mapping. Verify that `node --test test/cli.test.ts test/package.test.ts` passes.

## 3. Documentation

- [x] 3.1 Edit `README.md` as [design decision 5](design.md#5-readme) states. Verify that
  `grep -n 'spec-ids init' README.md` shows the "run `spec-ids init` first" sentence, the
  `npx spec-ids init` line and the `init` list item. Verify that the list items of `## Commands`
  have the numbers 1 to 7 in order.

## 4. Static verification

- [x] 4.1 Verify that `npm run typecheck`, `npm run lint`, `npm run sast` and `npm run build`
  each exit with status 0, and that `node src/cli/main.ts check` in the repository root writes
  `spec identifiers: ok`.

## Workflow follow-up

- At archive, the sync of the delta adds CMD-010 to `openspec/specs/identifier-commands/spec.md`.
  The archive commit raises `next` of `CMD` in `openspec/spec-ids.yaml` from 10 to 11 with
  `spec-ids sync`, because the project rules allow a ledger change only in that commit.
