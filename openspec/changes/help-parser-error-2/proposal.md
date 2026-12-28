# Proposal

## Why

`--help` after a command writes a parser error and exits with status 2
([issue #16](https://github.com/cairn-proofs/spec-ids/issues/16)). For example,
`spec-ids new --help` writes `Unknown option '--help'. To specify a positional argument starting
with a '-', ...` and the usage on standard error. The text comes from `util.parseArgs` of Node.js,
not from this tool. `check`, `init`, `retire`, `show`, `sync` and `prefix add` do the same, and
`spec-ids prefix --help` writes `missing command`. The README says that `--help` writes the usage.
An agent ran `spec-ids new --help` to learn how `new` works and got no answer.

## What Changes

1. `spec-ids <command> --help` writes the same usage as `spec-ids --help` on standard output and
   exits with status 0. This applies to each command of the usage: `check`, `init`, `new`,
   `prefix add`, `retire`, `show` and `sync`. It also applies to `spec-ids prefix --help`.
2. `--help` has this effect at each position after the command name and before a `--`
   argument. The tool does not check the other arguments and does not run the command.
3. The README sentence on `--help` names `spec-ids <command> --help`.

Decision: the tool writes the one shared usage, not a usage for each command. Source: the issue
asks for "the same usage as `spec-ids --help`". It names a different message only for the case
that the shared usage is out of scope.

Decision: `--help` after other arguments, as in `spec-ids new PRS --help`, also writes the usage.
Source: the issue states that the parser error is the defect. A rule that accepts `--help` only
as the sole argument leaves that parser error for `spec-ids new PRS --help`.

Decision: an unknown command followed by `--help`, as in `spec-ids list --help`, stays a usage
error with status 2. Source: [CMD-002.01] requires status 2 for `spec-ids list`, and the issue
asks for a change only for the commands of the tool.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

1. `identifier-commands`: a new requirement CMD-011 states that `--help` after a command writes
   the usage and exits with status 0. The text of [CMD-002] does not change,
   and CMD-011 takes precedence over it for the argument `--help`.

## Impact

1. Code: `src/cli/main.ts`, the argument handling before `parseArgs`.
2. Tests: `test/cli.test.ts` and `test/package.test.ts`.
3. Documentation: `README.md`, the sentence on `--help` below `## Commands`.
4. Public behavior: `--help` after a command gives status 0 instead of status 2. No other
   argument list changes its exit status or its output.
5. Ledger: at archive, the sync adds CMD-011 to the main spec and raises `next` of `CMD` in
   `openspec/spec-ids.yaml` from 11 to 12.
6. Dependencies: none.
