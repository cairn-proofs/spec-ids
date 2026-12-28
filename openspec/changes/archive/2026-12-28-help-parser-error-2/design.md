# Design

## Context

See [proposal.md, Why](proposal.md#why) for the motivation. `src/cli/main.ts` is the entry of
the tool. It imports only Node.js built-ins. It handles the arguments in this order:

1. When `args[0]` is `--help`, it writes `USAGE` on standard output and sets exit status 0.
2. When `args[0]` is `--version`, it writes the version.
3. Otherwise it finds the command in the table `commands`. For `prefix`, the name is `prefix add`
   only when `args[1]` is `add`. Otherwise the name is `undefined` and the tool writes
   `missing command`.
4. It calls `parseArgs` with `strict: true` and the options of the command. No command has a
   `help` option, so `parseArgs` throws `Unknown option '--help'` and `usageError` writes that
   message and the usage on standard error with status 2.
5. It calls the `validate` function of the command, and loads the command module only when the
   arguments are valid.

[PKG-004] requires that the entry loads no YAML parser and no command code before it parses the
arguments. The test `PKG-004.01 help loads no YAML parser and no command code` in
`test/package.test.ts` checks this for `spec-ids --help`.

## Goals / Non-Goals

**Goals:**

1. The argument lists of [CMD-011] in [the delta spec](specs/identifier-commands/spec.md) write
   the usage on standard output and exit with status 0.
2. Each other argument list keeps its output and its exit status.

**Non-Goals:**

1. A usage text for each command, or a change to the text of `USAGE`.
2. A short option `-h`.

## Decisions

### 1. Look for `--help` before the command lookup and before `parseArgs`

Add one check to the `else` branch of `src/cli/main.ts`, before the code that sets `name`. The
check applies when `args[0]` is `prefix` or `Object.hasOwn(commands, args[0])` is true. It takes
`args.slice(1)`, cuts it at the first argument that is exactly `--`, and looks for an argument
that is exactly `--help` in the part before the cut. When it finds one, it writes `${USAGE}\n` on
standard output and sets `process.exitCode = 0`. The tool then does not call `parseArgs`,
`validate` or `load`. Use one helper function, `writeUsage(): number`, for this case and for the
existing `args[0] === "--help"` case, so the two cases write the same bytes.

The key `prefix add` of `commands` has a space, so it never equals one argument. The check thus
accepts `prefix` through its own test, and `spec-ids prefix add --help` matches through
`args[0] === "prefix"`.

Rejected: add `help: { type: "boolean" }` to the options of each command and test `values.help`
after `parseArgs`. Reason: `parseArgs` throws on an unknown option or on a string option without
a value before the tool can read `values.help`. Thus `spec-ids check --bogus --help` keeps the
parser error, and [CMD-011] says that the tool does not check the other arguments. The type
`CommandSpec.options` also allows only string options.

Rejected: accept `--help` only when it is the only argument after the command. Reason:
`spec-ids new PRS --help` then keeps the parser error, which is the defect of the issue.

### 2. Boundaries of the check

1. An argument `--help` after `--` is a positional argument, as `parseArgs` treats it. Thus
   `spec-ids new -- --help` keeps its current usage error from `validate`, with status 2
   ([CMD-011.05]).
2. An argument such as `--help=x` or `--reason=--help` is not exactly `--help`, so the check does
   not match it. `parseArgs` handles it as before.
3. `spec-ids check --base --help` matches the check, so it writes the usage. The user typed
   `--help`, and [CMD-011] puts no condition on the position of `--help` before `--`.
4. An unknown command, as in `spec-ids list --help`, does not match the check. The tool writes
   `unknown command: list` with status 2 ([CMD-011.06], [CMD-002.01]).

### 3. Error behavior

The change adds no failure condition. The help path reads no file, runs no git command and loads
no command module, so it cannot fail with status 1. A write error on standard output behaves as
it does for `spec-ids --help` today: the change adds no handler for it. The tool writes no log
line. The other paths of `main.ts` do not change, so each usage error keeps its message on
standard error and status 2 ([CMD-002]).

### 4. Ownership of the rule

`src/cli/main.ts` owns the rule, because it owns the argument handling and the usage text. The
command modules and the library functions do not see `--help`, so the library API does not
change.

### 5. Documentation

1. In the module comment of `src/cli/main.ts`, change `Thus \`spec-ids --help\` loads no YAML
   parser` to `Thus \`spec-ids --help\` and \`spec-ids <command> --help\` load no YAML parser`.
2. In `README.md`, replace the line `` `--help` writes the usage and `--version` writes the
   version. `` with this text:

   ```markdown
   `spec-ids --help` and `spec-ids <command> --help` write the usage and exit with status 0.
   `spec-ids --version` writes the version.
   ```

### 6. Tests

All tests run the tool as a process, as the other tests of `test/cli.test.ts` do. No unit test is
useful, because the change is in the entry module, which runs its code on import.

1. `test/cli.test.ts` gets one test for each scenario of [CMD-011], named
   `CMD-011.0N <scenario name>`. The tests for CMD-011.01 to CMD-011.04 compare `stdout` with the
   `stdout` of `run(dir, ["--help"])`. The tests for CMD-011.05 and CMD-011.06 assert status 2, an
   empty `stdout`, and a `stderr` that contains `Usage: spec-ids <command> [options]`.
2. `test/cli.test.ts` also gets a test `CMD-011 help after each command`. It runs these argument
   lists in a project with the `passing` files: `check --help`, `check --bogus --help`,
   `init --help`, `new --help`, `new PRS --help`, `prefix --help`, `prefix add --help`,
   `prefix add RWD --capability widget-rules --help`, `retire --help`, `show --help` and
   `sync --help`. For each list it checks status 0, the `stdout` of `--help`, an empty `stderr` and
   an unchanged ledger.
3. `test/package.test.ts` gets a test `PKG-004 help after a command loads no YAML parser and no
   command code`. It calls `loaded(["new", "--help"])` and makes the same assertions as
   `PKG-004.01`.

## Risks / Trade-offs

1. [A script uses `--help` after a command to get status 2] → The README documents no such use.
   The README already says that `--help` writes the usage.
2. [`spec-ids check --base --help` writes the usage instead of a usage error] → The result is
   status 0 and no git command, so it has no side effect.
