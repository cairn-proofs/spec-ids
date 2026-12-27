# Design

## Context

See [proposal.md](proposal.md#why) for the motivation. The repository holds only scaffold files:
`README.md`, `CONTRIBUTING.md`, `DEVELOPING.md`, `LICENSE` (MIT, Always August, LLC) and
`openspec/`. It has no code, no `package.json` and no main specs.

The code to port is in `oscal-bindings-specs` at commit `6060c93`:

1. `scripts/spec-ids.ts` (175 lines): the identifier patterns, `canonical`, `render`, `parseSpec`,
   `parseLedger` and `isRetired`.
2. `scripts/spec-markdown.ts` (72 lines): `proseLines`, `withoutCode`, `anchors`,
   `readRepository` and the patterns `SPEC_PATH`, `REQUIREMENT`, `SCENARIO` and `LINK`.
3. `scripts/check-spec-ids.ts` (643 lines): `checkSpecIds`, `readBase`, `storeSpecs` and the
   self-test. The self-test has 42 calls of `scenario(...)` on one fixture, 8 calls of
   `bindingScenario(...)` against the contract store, and one test of `readBase` in a repository
   with no commit.

These files carry an Apache-2.0 header with the copyright of Always August, LLC. This repository
is MIT with the same copyright holder, so the holder can license the ported code under MIT. The
ported files get no Apache-2.0 header.

The store uses `yaml` 2.9.1, `github-slugger` 2.0.0 and `typescript` 7.0.2, with exact version
pins. OpenSpec declares `engines.node` `>=22.20.0`.

The identifier headings of the projects that the grammar must accept, counted with `grep` on the
main specs of each local checkout:

| Repository | Commit | Headings | Form |
|---|---|---|---|
| `cairn-proofs` | `ab9ddcb` | 748 | bracketed, prefixes of up to 8 letters |
| `oscal-bindings-specs` | `b0218c9` | 1282 | bare |
| `oscal-bindings-go` | `cb751c4` | 617 | bare |
| `oscal-bindings-rust` | `0c1504e` | 48 | bare |
| `OscalPythonBindings` | `1f793ad` | 303 | bare |
| `oscal-bindings-typescript` | `f4b7aab` | 0 | no main specs |

Each of these headings matches the grammar of
[identifier-grammar](specs/identifier-grammar/spec.md).

## Goals / Non-Goals

**Goals:**

1. A library whose modules a later phase can call from a fork of OpenSpec with no rewrite.
2. Byte-for-byte the same failure text as the store's checker for the rules of the issue's rule
   table, in the same order.
3. Ledger edits that change only the lines of the entries that they add or change.

**Non-Goals:**

1. A continuous-integration workflow for this repository. The issue does not ask for one.
2. An identifier check of this repository's own specs. The ledger of this repository comes into
   existence at the archive of this change.
3. The environment variable `SPEC_IDS_BASE`. The command takes `--base`. The issue sets only the
   default value `HEAD`.

## Decisions

### Technology stack

1. Language: TypeScript, compiled by `typescript` 7.0.2 with `module` and `moduleResolution`
   `NodeNext`, `target` `ES2023`, `strict`, `erasableSyntaxOnly`, `allowImportingTsExtensions`
   and `rewriteRelativeImportExtensions`. Source imports use `.ts` extensions, and `tsc` writes
   `.js` extensions to `dist/`. Reason: the store uses this compiler, and the import rewrite lets
   Node run the sources with no extra tool.
2. Runtime: Node.js `>=22.20.0`, ES modules (`"type": "module"`). Reason: the issue sets this
   minimum, the same as OpenSpec.
3. Runtime dependencies: `yaml` 2.9.1 and `github-slugger` 2.0.0, pinned exactly. Reason: the
   ported code uses them, and the same slugger gives the same anchors as the store.
4. Development dependencies: `typescript` 7.0.2 and `@types/node` 22.20.8. Reason: the types of
   the minimum Node version stop the use of a newer Node API.
5. Tests: the built-in `node:test` runner with `node:assert/strict`. Node 22.20 strips TypeScript
   types by default, so `node --test 'test/**/*.test.ts'` runs the tests from source. Alternative:
   `vitest`, which OpenSpec uses. Rejected because `npm install` from git installs the development
   dependencies of the package to run `prepare`, and `vitest` adds many packages to each install
   of each project.
6. Argument parsing: `parseArgs` of `node:util`. Alternative: `commander`, which OpenSpec uses.
   Rejected because the later phase calls the library and not this command-line code, and
   `parseArgs` adds no dependency.
7. Package name: `@cairn-proofs/spec-ids`, with the command `spec-ids`. Reason: the scope is the
   owner in `github:cairn-proofs/spec-ids`, and a scoped name cannot collide with a registry
   package of another owner.

### Package layout

1. `package.json`: `name` `@cairn-proofs/spec-ids`, `version` `0.1.0`, `license` `MIT`,
   `type` `module`, `engines.node` `>=22.20.0`, `exports` `{ ".": "./dist/index.js" }` with its
   types file, `bin` `{ "spec-ids": "./dist/cli/main.js" }`, `files` `["dist"]`. npm always adds
   `package.json`, `README.md` and `LICENSE` to the package.
2. Scripts:
   1. `prepare`: `tsc -p tsconfig.build.json`. npm runs it for a git dependency, so the install
      builds `dist/`.
   2. `build`: the same command.
   3. `typecheck`: `tsc -p tsconfig.json --noEmit`, over `src/`, `test/` and `scripts/`.
   4. `test`: `node --test 'test/**/*.test.ts'`.
3. `tsconfig.build.json` extends `tsconfig.json`, includes only `src/`, and writes `dist/` with
   declaration files.
4. `.gitignore` adds `dist/` and `node_modules/`.
5. `src/cli/main.ts` starts with `#!/usr/bin/env node`. `tsc` keeps the line.

### Modules

Each library module is a pure function of its inputs, except `src/repo.ts`. No module below
`src/` other than `src/cli/` imports `src/cli/`, and no module imports an OpenSpec package. Thus
[PKG-003](specs/package-distribution/spec.md) holds.

| Module | Holds | Ported from |
|---|---|---|
| `src/ids.ts` | the identifier patterns, `canonical`, `render`, `PREFIX` | `spec-ids.ts` |
| `src/markdown.ts` | `Files`, `SPEC_PATH`, `proseLines`, `withoutCode`, `anchors`, `headingText`, `links` | `spec-markdown.ts` |
| `src/spec.ts` | `Heading` (with `line`), `parseSpec`, `parseSpecs` | `spec-ids.ts` |
| `src/ledger.ts` | `LEDGER`, `Ledger`, `ledgerExists`, `parseLedger`, `isRetired` | `spec-ids.ts` |
| `src/ledger-edit.ts` | `addPrefix`, `addRetired`, `setNext` | new |
| `src/rules.ts` | `checkSpecIds`, `citations` | `check-spec-ids.ts` |
| `src/repo.ts` | `readRepository`, `readBase` (Node `fs` and git) | both |
| `src/commands/*.ts` | `check`, `newId`, `prefixAdd`, `retire`, `show`, `sync` | new |
| `src/index.ts` | re-exports every module above | new |
| `src/cli/main.ts` | argument parsing, the command table, usage, version | new |
| `src/cli/run.ts` | reads the project, calls a command, writes output and the ledger | new |
| `src/cli/commands/*.ts` | one file for each command: takes the parsed options, calls `run.ts` | new |

A command function takes `{ files: Files, base?: Files | Error, ...arguments }` and returns
`{ stdout: string[], stderr: string[], code: 0 | 1, ledger?: string }`. `ledger` is the new
ledger text, present only when the command edits the ledger and succeeds. The command functions
do no I/O, so unit tests call them on in-memory file maps.

`Ledger` keeps the ported shape: `prefixes: Map<string, { capability, next }>` and
`retired: Map<string, { replacedBy?, reason }>`. Each prefix entry also has `fields`, the parsed
YAML mapping of the entry, so the store can read `implemented-by` and run its three rules on top.
The library drops the `contractStore` parameter of `parseLedger`, the `store` parameter of
`checkSpecIds` and the function `storeSpecs`. `ledgerExists(files)` gives
[LDG-001](specs/identifier-ledger/spec.md) to a program without a read of failure text.
`parseSpecs(files)` returns the headings of every main spec, and `citations(files)` yields each
bracketed identifier with its file and line, so the store can check its own citations.

### Command startup

`src/cli/main.ts` imports only `node:util` and `node:process`. It holds a table from command name
to a loader and the option table of each command (`parseArgs` options), so `main.ts` rejects an
unknown option before it loads command code. The loader table is, for example `check: () => import("./commands/check.ts")`, where each file below
`src/cli/commands/` imports `src/cli/run.ts` and its library command. `main.ts` validates the
arguments, then calls the loader of the one command that runs. `--version` reads `package.json`
with `node:fs` at the time of the call. Thus [PKG-004](specs/package-distribution/spec.md) holds,
the startup rule of OpenSpec's `CONTRIBUTING.md` that the issue names.

### Identifier grammar

The ported patterns change in two ways. The prefix is `[A-Z]{2,}`, with no upper bound. The
heading patterns accept the bracketed form:

1. Requirement: `^(?:\[(?<p>[A-Z]{2,})-(?<n>\d+)\]|(?<p2>[A-Z]{2,})-(?<n2>\d+)) \S`.
2. Scenario: the same with `\.(?<m>\d+)` after each number.

The number checks of `wellFormedNumber` stay: three or more digits for a requirement, two or more
for a scenario, and no extra leading zero. They accept the number zero (`000`, `00`), as the store
does, because the goal is the same output as the store. No rule tracks such a heading. `canonical` takes the bare form only. The heading pattern strips the brackets before it calls
`canonical`, and the ledger and the command arguments do not, so `[WID-002]` is not valid there.
The `[scenario-parent]` check compares canonical
identifiers, so a bracketed scenario under a bare requirement passes. The citation pattern is
`\[([A-Z]{2,}-\d+(?:\.\d+)?)\]`. A bracketed heading identifier is also a citation. A
well-formed one is live, so it resolves. `[forward-citation]` skips each requirement heading
line, as the port does. A scenario identifier cites its own requirement, which the rule
allows.

### Linear-time matching

Each pattern is anchored or starts with a literal, and has no nested quantifier. Three ported
patterns can backtrack in quadratic time, and the port replaces them:

1. `REQUIREMENT` and `SCENARIO` (`^### Requirement:\s*(.*)$`): a line with many spaces and an
   interior `\r` backtracks once for each space. The replacement is `headingText(line, marker)`:
   `line.startsWith(marker)`, then `slice` and `trimStart`. The result is the same for each line
   with no line terminator in it.
2. The heading pattern of `anchors` (`^#{1,6}\s+(.*?)\s*#*\s*$`): a heading with a long run of
   spaces before its end is quadratic. The replacement matches `^#{1,6}\s+` and then removes the
   closing sequence with string functions: `trimEnd`, remove the trailing `#` characters,
   `trimEnd`. The result is the same, because JavaScript `\s` and `trimEnd` remove the same
   characters.
3. `LINK` (`\]\(([^)\s]+)(?:\s+"[^"]*")?\)`): a line that repeats `](` scans the rest of the line
   from each `](`. The replacement is `\]\(([^()\s\]]+)(?:\s+"[^"]*")?\)`. A target can then not
   hold `(` or `]`, and [CHK-013](specs/identifier-check/spec.md) states this limit. No link in
   the store's specs or docs has such a target, and the comparison of the task group "Store
   parity" proves it.

The other patterns (`ID`, `CITATION`, the fence pattern `^\s*(```|~~~)`, the code span pattern
`` `[^`]*` ``, `SPEC_PATH`, `^[a-z]+:`) are linear: each failed attempt stops at the next
character that cannot match. The slug pattern of `github-slugger` is one character class. A test
runs each function on hostile lines of 100,000 characters, in a time limit of one second each, and
a quadratic pattern needs minutes on such a line. Alternative: the non-backtracking engine of V8
(`--enable-experimental-regexp-engine`). Rejected because a library cannot set a V8 flag in the
process of its caller.

### Rule behavior

`checkSpecIds(files, base)` keeps the ported order of rules and the ported text of each message,
from the rules `[duplicate-id]` to `[forward-citation]`. One rule changes. The issue's rule table
states that each identifier at the base ref is live or retired. The ported `[vanished-scenario]`
checks only scenarios. The library also checks each base requirement identifier whose prefix has
no ledger entry or whose number is at or above `next`, with the same message text. A requirement
below `next` stays the job of `[missing-id]`, so the store gets no new failure for a removed
requirement. Reason: the rule table defines no-vanish for every identifier, and the issue keeps
the store's output.

`[ledger]` failures keep their text, except the `implemented-by` failure, which stays in the
store. The ledger pattern for a prefix is `^[A-Z]{2,}$`.

### Base ref

`readBase(root, ref)` keeps the port: `git ls-tree -r --name-only <ref> -- openspec/specs`, then
`git show <ref>:./<file>` for each main spec, with `execFileSync` and no shell. The `./` makes the
path relative to the project directory, the same as the output of `ls-tree`, for a project below
the root of its git repository. With the ref `HEAD` and no commit in the repository, the base is
empty. Any other git failure returns an `Error` with the text `<ref>: <first line of the git
message>`, and the caller turns it into the failure of
[CHK-008](specs/identifier-check/spec.md). The command-line code rejects a ref that is empty or
starts with `-` before it runs git, so git cannot read the ref as an option.

### Commands

1. `check`: `checkSpecIds`, then the output lines of
   [CHK-002](specs/identifier-check/spec.md). It is the only command that reports a ledger
   failure as a rule failure.
2. `new`: the argument is a prefix when it matches `^[A-Z]{2,}$`, and a requirement when
   `canonical` gives a requirement identifier. A scenario identifier is a usage error. The open
   change specs are the files that match
   `^openspec/changes/(?!archive/)[^/]+/specs/.+/spec\.md$`. Their headings use the same parser,
   and malformed headings are skipped.
3. `prefix add`: `addPrefix`. The command checks that the prefix and the capability are new.
4. `retire`: `addRetired`. The command checks the five conditions of
   [CMD-006](specs/identifier-commands/spec.md) in the listed order and reports the first that
   fails. The identifier can be in any form that `canonical` accepts, and the ledger gets the
   `render` form.
5. `show`: a lookup in the live headings of `parseSpecs` and the ledger. When an identifier is
   live and retired, the command writes both blocks, live first.
6. `sync`: the conditions of [CMD-009](specs/identifier-commands/spec.md) first. The command
   compares each base identifier with the live headings and `isRetired`, with no exception for a
   number below `next`. It then calls `setNext` once for each prefix whose highest live number is
   at or above `next`.

Reason for the failure of each command other than `check` on a `[ledger]` failure: a number from a
broken ledger can be wrong, and the no-reuse policy depends on the ledger.

### Ledger edits

`src/ledger-edit.ts` edits the ledger text in place. It parses the text with
`YAML.parseDocument`, finds the node to change, and splices new text at the offsets of
`node.range`. It does not call `Document.toString()`, because that call folds the long `reason`
values of the store again and changes lines that the edit does not touch.

1. `setNext(text, prefix, next)`: replace the text of the `next` scalar of the entry.
2. `addPrefix(text, prefix, capability)`: when `prefixes` is a flow map with entries, throw
   `LedgerEditRefusal` (see Errors). Otherwise insert `<indent><PREFIX>:`,
   `<indent>  capability: <name>` and `<indent>  next: 1` after the end of the value of the last
   entry. `<indent>` is the column of the first key of the map, or two spaces when the map is
   empty. An empty flow map `{}` is replaced by the new lines on the next line. An inserted block
   starts with `\n` when the text before the insertion offset does not end in `\n`. Reason for
   the refusal: a flow collection with entries needs flow-form insertion with its own quoting
   rules, and a refusal writes nothing and keeps the layout of the file. The ledgers of the six
   projects use block form.
3. `addRetired(text, entry)`: when `retired` is a flow list with entries, throw `LedgerEditRefusal`
   as in item 2. Otherwise insert `<indent>- id: <ID>`, `<indent>  reason: <reason>` and, when
   given, `<indent>  replaced_by: <ID>` after the end of the last item. An empty flow list `[]` is
   handled as in item 2.
4. Each scalar value is written with `YAML.stringify(value, { lineWidth: 0 }).trimEnd()`, so YAML
   quotes it when it must and the text has no final line break. A value has no line break,
   because Input validation rejects it.
5. After each edit, the function parses the new text with `parseLedger`. When the parse gives a
   failure or does not hold the new value, the function throws, and the command writes nothing.
   This is a defect in the tool, not a user error.

`src/cli/run.ts` writes a new ledger to `openspec/spec-ids.yaml.tmp-<pid>` in the same directory,
then renames it over the ledger, so a crash leaves the old ledger or the new one.

### Input validation

| Input | Rule | On failure |
|---|---|---|
| Command name | one of the six commands, `prefix` needs `add` | usage error, exit 2 |
| Options | `parseArgs` with `strict: true`, only the options of the command | usage error, exit 2 |
| `<PREFIX>` | `^[A-Z]{2,}$` | usage error, exit 2 |
| `<ID>`, `--replaced-by` | `canonical` gives an identifier. `new` needs a requirement | usage error, exit 2 |
| `--base` | not empty, does not start with `-` | usage error, exit 2 |
| `--capability` | required for `prefix add`. One path segment of [CMD-005](specs/identifier-commands/spec.md), so no line break | usage error, exit 2 |
| `--reason` | required for `retire`. Not empty after `trim`, no `\n` or `\r` | usage error, exit 2 |
| Ledger text | the rules of [identifier-ledger](specs/identifier-ledger/spec.md), with `next` from 1 to 99999 so that `[missing-id]` does at most 99,998 steps for each prefix. The default `maxAliasCount` of `yaml` limits YAML aliases | `check`: rule failure. Other commands: exit 1 |
| Spec text | none. The parse of each line takes linear time | heading failures |

### Errors

| Operation | Failure | Kind | Caller gets |
|---|---|---|---|
| Read of `openspec/` and `docs/` | I/O error | fatal | message on stderr, exit 1 |
| Read of the base ref | git error | rule failure | `[vanished-scenario] cannot read ...`, exit 1 |
| Ledger parse | missing, not YAML, bad entry | rule failure for `check`, fatal for others | the `[ledger]` lines, exit 1 |
| Command refusal | a condition of CMD-003 to CMD-009 | expected | one message line, exit 1, no write |
| Ledger edit | `prefixes` or `retired` is a flow collection with entries (`LedgerEditRefusal`) | expected | `openspec/spec-ids.yaml: <key> is a flow collection with entries; edit it by hand.` on stderr, exit 1, no write |
| Ledger edit | new text fails to parse | defect | `internal error: ...` on stderr, exit 1, no write |
| Ledger write | temporary file or rename fails | fatal | message on stderr, exit 1. The old ledger stays |
| Arguments | see the validation table | usage | message and usage on stderr, exit 2 |

The tool has no log. Each message goes to standard error, and each result goes to standard
output. A usage error has exit status 2, so a script can tell a wrong call from failing
identifiers. Reason: `parseArgs` errors are usage errors, and the POSIX tools use status 2 for
them.

### Invariants

1. No-reuse: `[retired-reuse]` in `checkSpecIds` enforces it, and `retire` refuses a live
   identifier. `new` adds one to the highest live or retired number. The rules own it, because only
   they see the ledger and every spec together.
2. No-vanish: `[vanished-scenario]` and `[missing-id]` enforce it. `sync` refuses to write when it
   fails, because a `next` value from an incomplete merge hides the gap.
3. One prefix for each capability: `[prefix]` enforces it, and `prefix add` refuses a second
   prefix for a capability.
4. The ledger file is valid after each edit: `ledger-edit.ts` owns it, with the parse after each
   edit. It is the only module that writes ledger text.

### Tests

1. Unit tests on in-memory file maps:
   1. `test/grammar.test.ts`: the scenarios of
      [identifier-grammar](specs/identifier-grammar/spec.md) that need no rule, the hostile lines,
      and each heading line in `test/fixtures/headings/<repository>.txt`.
   2. `test/ledger.test.ts`: the scenarios of
      [identifier-ledger](specs/identifier-ledger/spec.md), with a fixture ledger that has
      comments, folded `reason` values, flow entries and `implemented-by` fields.
   3. `test/rules.test.ts`: the 39 fixture scenarios of the store's self-test without the three
      `STO-061` scenarios, with the store's needles, and the scenarios of
      [identifier-check](specs/identifier-check/spec.md) that the self-test does not have.
   4. `test/commands.test.ts`: the scenarios of
      [identifier-commands](specs/identifier-commands/spec.md) on the command functions.
2. Integration tests that run `node src/cli/main.ts` in a temporary git repository:
   1. `test/cli.test.ts`: exit statuses, standard output and standard error, the ledger write,
      `--help`, `--version`, usage errors, and the `readBase` test of the store in a repository
      with no commit.
   2. `test/package.test.ts`: `spec-ids check --bogus` loads no module of `src/` other than
      `src/cli/main.ts`, the static imports of `src/cli/main.ts` are only `node:` modules, no
      module outside `src/cli/` imports `src/cli/`, and no module imports an OpenSpec package. A
      run of `spec-ids --help` with a module-load hook loads no `yaml` module.
3. `scripts/compare-store.ts <store-checkout> <commit>`: the store parity check. It clones the
   checkout to a temporary folder, checks out the commit and runs `npm ci`. Then for each case it
   runs the store's checker (`npx tsx scripts/check-spec-ids.ts`) and `node <this
   repository>/dist/cli/main.js check`. It keeps the standard error lines whose rule is in the
   issue's rule table, and requires the two lists to be equal. The cases are the clean tree and
   one change for each rule of the table:
   1. `[duplicate-id]`: a duplicate identifier.
   2. `[prefix]`: a capability without a prefix.
   3. `[next]`: a heading at `next`.
   4. `[missing-id]`: a raised `next`.
   5. `[vanished-scenario]`: a removed scenario heading.
   6. `[retired-reuse]`: a retired live identifier.
   7. `[replaced-by]`: a retired entry with a `replaced_by` that is not live.
   8. `[citation]`: a citation of an unknown identifier.
   9. `[forward-citation]`: a forward citation.
   10. `[link]`: a link to a missing anchor.

    Each case fails unless both checkers report
   at least one failure of its rule.
4. The heading fixtures hold every line that starts with `### Requirement:` or `#### Scenario:` in
   `openspec/specs/*/spec.md` of each local checkout of the table in [Context](#context). The
   first line of each fixture is a comment with the repository and the commit. The fixture of
   `oscal-bindings-typescript` is empty because that repository has no main specs.

### Release

The release is the annotated tag `v0.1.0` on the commit that the build step pushes, after each
check passes. The `build` step must finish each task, and the review of the pull request is not
part of it, so the tag cannot wait for the merge. Reason: the issue requires the tag, and the
workflow requires that the build step finish it. The repository allows merge commits, so the
pull request must merge with a merge commit, which keeps the tagged commit in the history of
`main`. The install test in an empty folder runs against the pushed tag.

The tag `v0.1.0` stays published and unmoved on `79c6205`. The review fixes and the added tests
came after it, so the release is the tag `v0.1.1` on `750e1cf`. Reason: a project lockfile records
the commit of a tag. The `version` field of `package.json` stays `0.1.0` at that commit, so
`spec-ids --version` writes `0.1.0`.

## Risks / Trade-offs

1. [The review asks for changes after the tag exists] → A fix gets the tag `v0.1.1`. A tag is
   never moved, because a project lockfile records the commit.
2. [A squash merge leaves the tagged commit out of `main`] → The tag still resolves for
   `npm install`. The follow-up of `tasks.md` states that the merge must be a merge commit.
3. [A time limit in a test can fail on a slow machine] → The limit of one second is about 1,000
   times the linear cost of a 100,000-character line. A quadratic pattern needs minutes.
4. [`npm ci` of the store in `scripts/compare-store.ts` needs the network] → The script is a
   one-time check for the release and for each store move, not a part of `npm test`.
5. [The narrowed `LINK` pattern skips a target with `(` or `]`] → The spec states the limit, and
   the store parity check shows that no current link depends on it.
6. [A TypeScript 7 option behaves other than in TypeScript 5] → The setup task builds `dist/` and
   checks that its imports end in `.js` before any library code depends on it.
