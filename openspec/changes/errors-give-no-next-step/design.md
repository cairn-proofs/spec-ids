# Design

## Context

See [proposal.md, Why](proposal.md#why) for the motivation. The function `newId` in
`src/commands/new.ts` returns each failure of `spec-ids new` as one line in `stderr`, with `code`
1. The command-line wrapper `src/cli/commands/new.ts` and `src/cli/run.ts` write these lines to
standard error unchanged. The two failures of this change are on these lines of
`src/commands/new.ts`:

1. Line 28: `` `prefix ${argument} is not in ${LEDGER}.` `` for a prefix that the ledger does not
   have.
2. Line 63: `` `requirement ${render(requirement)} is not in the specs.` `` for a requirement that
   no main spec and no open change spec has.

`src/commands/retire.ts` line 27 has the same unknown-prefix text as line 28. The test
`CMD-006 rejects an empty reason and checks failures in order` in `test/commands.test.ts` expects
that text for `retire`.

## Goals / Non-Goals

**Goals:**

1. Each of the two failures of `new` names the next step, with the text of the scenarios
   [CMD-003.04] and [CMD-004.05] in
   [the delta spec](specs/identifier-commands/spec.md).
2. The README item on `new` states the three facts of
   [proposal.md, What Changes](proposal.md#what-changes) item 3.

**Non-Goals:**

1. A change to the failure text of `retire`, `show` or another command.
2. A change to how `new` computes an identifier, or to its exit status.

## Decisions

### 1. Literal placeholders in the failure text

The new texts contain `<change>` and `<name>` as literal text. `newId` does not replace them with
the name of an open change or of a capability.
Reason: the issue gives the two texts with these placeholders. The command cannot know which
change the user works on, because more than one open change can exist. The command cannot know
the capability of a new prefix, because that capability can have no spec yet.

### 2. Change only the two strings in `newId`

`src/commands/new.ts` gets the new text on line 28 and line 63. Use one template literal for
each text. When a line is longer than 100 columns, join two template literals with `+`, as the
`req` helper of `test/commands.test.ts` does. The order of the checks in `newId` does not change.
The ledger failure comes first. The unknown prefix or the retired requirement comes next. The
unknown requirement comes last.

The unknown-prefix text of `retire` stays in `src/commands/retire.ts`. A shared constant for the
two commands is not useful, because the texts of the two commands are now different.

Rejected: a shared helper that adds a next step to each "is not in" failure of each command.
Reason: the issue asks for new text only for the two failures of `new`, and the project rules
require the smallest change.

### 3. Error behavior

The change adds no failure condition and removes none. Each of the two failures stays a
recoverable user error: `newId` returns `stdout: []`, the one new line in `stderr`, `code: 1` and
no `ledger`. The command-line tool writes the line to standard error, exits with status 1 and
writes no file, as [CMD-001] states. The tool writes no other log line.

### 4. README

Replace item 3 of the list below `## Commands` in `README.md` with this text. The other items and
their numbers do not change.

```markdown
3. `new <PREFIX>` writes the next requirement identifier. `new <PREFIX-NNN>` writes the next
   scenario identifier of that requirement. `new` reads the main specs and the open change specs
   below `openspec/changes/`, not the archived changes. `new` writes no file, so it writes the
   same identifier until a spec has the heading. To get several scenario identifiers for one
   requirement, write the heading of each scenario before you run `new` again.
```

The text states the three facts in the order of the issue. Each fact restates [CMD-003] or
[CMD-004], so the README makes no new promise.

### 5. Tests

1. Unit tests in `test/commands.test.ts`: change the expected `stderr` of
   `CMD-003.04 unknown prefix` and `CMD-004.05 unknown requirement` to the new texts. These tests
   already check `code` 1.
2. The test `CMD-006 rejects an empty reason and checks failures in order` keeps the old
   unknown-prefix text, which proves that `retire` did not change.
3. No new integration test in `test/cli.test.ts`. The command-line path writes each `stderr` line
   of a command unchanged, and the tests of [CMD-001] already cover that path. A run of
   `node src/cli/main.ts new XYZ` and `node src/cli/main.ts new CMD-099` in the repository root
   shows the two texts on standard error with exit status 1. The repository ledger has no prefix
   `XYZ`, and no spec of the repository has `CMD-099`.

## Risks / Trade-offs

1. [A script matches the old text exactly] → Accept the risk. The issue asks for the new text,
   the exit status stays 1, and the text of a failure is not a library export.
2. [A reader takes the literal `<change>` for a missing value] → The words "a spec below" tell
   the reader to choose the change.
