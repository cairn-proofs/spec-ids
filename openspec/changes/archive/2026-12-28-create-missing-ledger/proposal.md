# Proposal

## Why

A repository without `openspec/spec-ids.yaml` cannot use `spec-ids`. Each command fails with
`[ledger] openspec/spec-ids.yaml does not exist.`, and no command creates the ledger
([issue #5](https://github.com/cairn-proofs/spec-ids/issues/5)). The `cairn-spec-driven` preset
tells an agent to never edit the ledger by hand, so an agent in such a repository must stop. A
person must write `prefixes: {}` and `retired: []` by hand before the first `prefix add`.

## What Changes

1. Add the command `spec-ids init`. It creates `openspec/spec-ids.yaml` with an empty `prefixes`
   map and an empty `retired` list. It creates the `openspec/` directory when that directory does
   not exist.
2. `spec-ids init` refuses to write when `openspec/spec-ids.yaml` exists. It writes a failure,
   exits with status 1 and leaves the file unchanged.
3. `spec-ids check` on a missing ledger stays a failure. `prefix add` on a missing ledger stays a
   failure.
4. The library exports the command function `init`, as it exports the other command functions.
5. The README tells the reader to run `spec-ids init` first in a new repository.

Decision: a separate `init` command, not a `prefix add` that creates the ledger. Source: the
issue body asks for a separate command. It states that a separate command keeps `check` on a
missing ledger a failure. That result is correct for a repository that must have a ledger.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

1. `identifier-commands`: add the requirement for `spec-ids init`, and make `init` an exception
   to the rule that a command fails when the ledger does not exist.

## Impact

1. Code: `src/commands/init.ts` and `src/cli/commands/init.ts` are new. `src/cli/main.ts` gets the
   `init` entry in its command table and its usage text. `src/cli/run.ts` gets an exclusive
   write mode that creates the ledger directory and refuses to replace a file. `src/index.ts`
   exports `init`.
2. Tests: `test/commands.test.ts`, `test/cli.test.ts` and `test/package.test.ts`.
3. Documentation: `README.md`.
4. Public API: one new command and one new library export. No existing behavior changes.
5. Dependencies: none.
