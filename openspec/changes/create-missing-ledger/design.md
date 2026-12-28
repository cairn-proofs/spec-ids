# Design

## Context

See [proposal.md](proposal.md#why) for the problem, which
[issue #5](https://github.com/cairn-proofs/spec-ids/issues/5) reports. The requirements are in
[the delta of identifier-commands](specs/identifier-commands/spec.md).

The tool has two layers:

1. The library command functions in `src/commands/`. Each takes a `CommandInput` (in-memory file
   maps) and returns a `CommandResult` with output lines, an exit status and, for an edit, the new
   ledger text. They do no I/O. `commandLedger` in `src/commands/common.ts` makes each command
   other than `check` fail on a missing ledger.
2. The command-line layer in `src/cli/`. `src/cli/main.ts` holds the command table, validates the
   arguments, and imports only the module of the command that runs. `run` in `src/cli/run.ts`
   reads the project with `readRepository`, calls the command function, and writes a new ledger
   through a temporary file `openspec/spec-ids.yaml.tmp-<pid>` and `fs.renameSync`.

An empty ledger `prefixes: {}` and `retired: []` passes `spec-ids check` in a git repository with
no specs. A manual run of `node src/cli/main.ts check` on such a repository wrote
`spec identifiers: ok` and exited with status 0. Scenario LDG-004.02 of the main spec
`identifier-ledger` shows that `prefix add` and `retire` edit that empty form.

## Goals / Non-Goals

**Goals:**

1. One command, `spec-ids init`, gives a repository a valid empty ledger.
2. The command never replaces an existing file at `openspec/spec-ids.yaml`, also when another
   process creates the file between the read and the write.
3. The new ledger is complete or absent after a crash, as for the other edit commands.

**Non-Goals:**

1. No change to the failure text of `check` or of the other commands on a missing ledger.
2. No option of `init` to add prefixes or to replace a ledger.

## Decisions

### 1. A separate `init` command

`spec-ids init` creates the ledger. `prefix add` does not create it, and `check` on a missing
ledger stays a failure. Source: the issue body asks for a separate command and states that it
keeps `check` on a missing ledger a failure. The alternative, a `prefix add` that creates the
ledger, would remove the README step but makes a missing ledger normal in more than one place.
The issue names `init` as the example command name, and the tool has no command with that name.

### 2. Library function `init`

New file `src/commands/init.ts` exports `init({ files }: CommandInput): CommandResult`:

1. When `ledgerExists(files)` is true, it returns `stdout: []`,
   `stderr: ["openspec/spec-ids.yaml already exists."]` (built from `LEDGER`) and `code: 1`, with
   no `ledger`. It does not parse the file, so a ledger with a `[ledger]` failure gets the same
   refusal (scenario CMD-010.05).
2. Else it returns `stdout: ["Created openspec/spec-ids.yaml."]`, `stderr: []`, `code: 0` and
   `ledger: "prefixes: {}\nretired: []\n"`.

The text is a module constant. It is the text that the issue names, and the ledger editor
accepts it (scenario LDG-004.02). The name `init` follows the other command functions, which take
the command name (`check`, `retire`, `show`, `sync`). `src/index.ts` adds
`export * from "./commands/init.ts";` after the `check` export.

### 3. Exclusive write in `run`

`RunOptions` in `src/cli/run.ts` gets the optional field `create?: boolean`. Only the `init`
command sets it. When `create` is true and the result has a `ledger`, `run` does these steps:

1. `fs.mkdirSync(path.dirname(<root>/<LEDGER>), { recursive: true })`. This creates `openspec/`
   when it does not exist (scenario CMD-010.03).
2. `fs.writeFileSync(<root>/<temporary>, result.ledger)` with the temporary name of the existing
   code.
3. `fs.linkSync(<root>/<temporary>, <root>/<LEDGER>)`. A hard link fails with `EEXIST` when the
   target exists, so it never replaces a file. The ledger appears complete or does not appear.
   - On `EEXIST`, `run` writes `` `${LEDGER} already exists.` `` (the text of CMD-010.04, built
     from the `LEDGER` constant that `run.ts` already imports) and returns status 1. A dangling
     symlink at the ledger path reaches this case too, because `existsSync` is false for it.
   - On `EPERM`, `ENOSYS`, `ENOTSUP` or `EOPNOTSUPP` (a file system without hard links), `run`
     falls back to `fs.existsSync(<root>/<LEDGER>)` followed by `fs.renameSync` of the temporary
     file. When the file exists, it writes the same `already exists.` line and returns status 1.
     The ledger stays complete or absent. Only a file that another process creates between the
     check and the rename is lost, a window of two calls on such file systems only.
4. `fs.rmSync(<root>/<temporary>, { force: true })` in all cases, as best effort.

When `create` is false or absent, `run` keeps the `fs.renameSync` path without change. The module
adds `import path from "node:path";` for `path.dirname`.

Alternatives: `fs.renameSync` replaces an existing target. Thus it removes a ledger that
another process creates after the read. `fs.writeFileSync` with the flag `wx` refuses an existing
target. But a crash during the write leaves a partial ledger. That breaks the "whole new ledger
or nothing" rule of CMD-001. The hard link satisfies both rules. `mkdirSync` runs only in create
mode, because each other command needs an existing ledger and thus an existing directory.

Decision: create the `openspec` directory. Source: the first "done when" item of the issue asks
that a repository with no ledger gets a valid ledger from one command. A repository can lack both
the ledger and the directory.

### 4. Command-line entry

1. New file `src/cli/commands/init.ts` exports `run(): Promise<number>`. It returns
   `Promise.resolve(runCommand({ invoke: (input) => init(input), needsBase: false, create: true }))`,
   in the form of `src/cli/commands/sync.ts`.
2. `src/cli/main.ts` adds the table entry `init` with `options: {}`,
   `load: () => import("./commands/init.ts")` and
   `validate: (_values, positionals) => exact(positionals, 0, "spec-ids init")`. An extra
   argument or an option is a usage error with status 2, as CMD-002 states.
3. The `USAGE` text gets the line `  init                                 Create an empty ledger.`
   after the `check` line, so the commands stay in alphabetical order. The description column
   starts at the same column as the other lines.

### 5. README

In `README.md`, section `## Commands`:

1. After the paragraph that names the ledger, add: "In a new repository, run `spec-ids init`
   first. It creates the ledger with no prefixes and no retired identifiers."
2. Add `npx spec-ids init` to the code block after `npx spec-ids check`.
3. Add the list item "`init` creates `openspec/spec-ids.yaml` with `prefixes: {}` and
   `retired: []`, and the `openspec` directory when it does not exist. It refuses to replace an
   existing ledger." after the `check` item. Renumber the items that follow.

In section `## Library`, add `init` to the list of exported names after `check`.

### Validation of input

`spec-ids init` takes no argument and no option. `parseArgs` with `strict: true` rejects an
option, and `validate` rejects a positional argument. Each gives status 2 and writes nothing. The
only other input is the file system state, which the next section covers.

### Error handling

Each failure writes one line on standard error, exits with status 1, writes no standard output
and creates no ledger. The tool has no logger. Standard error is the only report.

| Operation | Failure | Result |
|---|---|---|
| Argument parse | Extra argument or option | Usage error, status 2 |
| `readRepository` | I/O error, for example `openspec` is a file or the ledger path is a directory | Error message, status 1 |
| `init` | `openspec/spec-ids.yaml` exists | `openspec/spec-ids.yaml already exists.`, status 1 |
| `mkdirSync` | `EACCES`, or a part of the path is a file | Error message, status 1 |
| `writeFileSync` of the temporary file | Any I/O error | Temporary file removed, error message, status 1 |
| `linkSync` | `EEXIST` (file created after the read, or a dangling symlink) | Temporary file removed, `openspec/spec-ids.yaml already exists.`, status 1, existing file unchanged |
| `linkSync` | `EPERM`, `ENOSYS`, `ENOTSUP` or `EOPNOTSUPP` | Fallback to `existsSync` and `renameSync`. A file found gives `openspec/spec-ids.yaml already exists.`, status 1. A `renameSync` error gives the error message, status 1 |
| `linkSync` | Any other I/O error | Temporary file removed, error message, status 1 |
| `rmSync` of the temporary file | Any error | Ignored. The ledger exists, status 0 |

Each failure is fatal for the run, and the user can run the command again after a fix. The
`EEXIST` race gives the text of CMD-010.04, as the specification requires. `run` builds it from
`LEDGER` and does not import command code.

### Ownership of the invariant

The rule "never replace an existing ledger" has two owners. The library function `init` owns the
specified refusal and its message, because a library caller must get the same answer as the
command line. `run` owns the guarantee against a race through the hard link, and the same message. Only the layer
that does I/O can make the test for the file and the write one operation.

### Tests

1. Unit tests in `test/commands.test.ts`, on in-memory maps: `init` on a map without a ledger
   returns the text and the output line. `parseLedger` of the text gives no failure. `init`
   on a map with a valid ledger and on a map with text that is not YAML returns the refusal and no
   `ledger`.
2. Integration tests in `test/cli.test.ts`, with the `project` and `run` helpers: CMD-010.01 to
   CMD-010.05, `spec-ids init extra` with status 2, a create-mode write failure, and the `EEXIST` mapping (a dangling symlink at
   `openspec/spec-ids.yaml` gives `openspec/spec-ids.yaml already exists.` and status 1). The write
   failure test uses a project without an `openspec` directory and makes the project directory
   read-only (mode `0o500`). It expects status 1, no standard output and no `openspec` directory.
   It skips when it runs as root, as the test "a ledger write failure keeps the old ledger" does.
3. `test/package.test.ts`: add `init` to the list of the test
   "PKG-003.01 main entry exports every promised operation".

## Risks / Trade-offs

1. [A file system without hard links rejects `linkSync`] → `run` falls back to `existsSync` and
   `renameSync` (Decision 3, step 3). The race window of two calls exists on those file systems
   only. The ledger is never partial.
2. [A failed `rmSync` leaves `openspec/spec-ids.yaml.tmp-<pid>`] → `readRepository` reads only
   Markdown files and the ledger, so the file has no effect on a later command. The other edit
   commands have the same behavior.
