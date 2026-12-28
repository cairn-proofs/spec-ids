# Tasks

## 1. Failure text of `new`

- [x] 1.1 In `src/commands/new.ts`, replace the unknown-prefix text with the text of
  [CMD-003.04] in [the delta spec](specs/identifier-commands/spec.md). Replace the
  unknown-requirement text with the text of [CMD-004.05]. Follow
  [design decision 2](design.md#2-change-only-the-two-strings-in-newid). In
  `test/commands.test.ts`, change the expected `stderr` of the tests `CMD-003.04 unknown prefix`
  and `CMD-004.05 unknown requirement` to the same texts, with `XYZ` and `PRS-099`. Verify that
  `node --test test/commands.test.ts` passes, and that
  `grep -rn 'is not in the specs\.' src test` finds no line.
- [x] 1.2 In the repository root, run `node src/cli/main.ts new XYZ` and
  `node src/cli/main.ts new CMD-099`. Verify that the first run writes the text of
  [CMD-003.04] with `XYZ` on standard error. Verify that the second run writes the text of
  [CMD-004.05] with `CMD-099` in place of `PRS-099`. Verify that each run exits with status 1.

## 2. Documentation

- [x] 2.1 Replace item 3 of `## Commands` in `README.md` with the text of
  [design decision 4](design.md#4-readme). Verify that
  `grep -n 'open change specs' README.md` and `grep -n 'writes no file, so' README.md` each find
  one line in item 3, and that the list items of `## Commands` have the numbers 1 to 7 in order.

## 3. Static verification

- [x] 3.1 Verify that `npm run typecheck`, `npm run lint`, `npm run sast` and `npm run build` each
  exit with status 0, and that `node src/cli/main.ts check` in the repository root writes
  `spec identifiers: ok`.

## Workflow follow-up

- At archive, the sync of the delta replaces CMD-003 and CMD-004 in
  `openspec/specs/identifier-commands/spec.md`. The change adds no identifier, so `next` of `CMD`
  in `openspec/spec-ids.yaml` stays 11.
