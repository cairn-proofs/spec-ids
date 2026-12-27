# Proposal

## Why

Each cairn-proofs project that keeps OpenSpec specs gives each requirement and scenario a stable
identifier and records the identifiers in the ledger `openspec/spec-ids.yaml`. The code that checks
the ledger lives only in `oscal-bindings-specs`, and no command queries or edits the ledger. Thus
the archive step of each project edits the ledger by hand
([issue #2](https://github.com/cairn-proofs/spec-ids/issues/2)).

This change makes this repository the one source of that toolset: a TypeScript library and a
command-line tool `spec-ids` that each project installs from a git tag.

## What Changes

1. Add a TypeScript library that parses identifier headings and the ledger, runs the identifier
   rules of the issue's rule table, and holds the logic of each command. The library imports
   nothing from OpenSpec and works on in-memory file maps.
2. Port the generic code from `oscal-bindings-specs` at commit `6060c93`: `scripts/spec-ids.ts`,
   `scripts/spec-markdown.ts`, and `scripts/check-spec-ids.ts` with its self-test fixtures. The
   contract-store parts stay in `oscal-bindings-specs`: the `implemented-by` field, the rule
   `[contract-store-prefix]`, and citations into the contract store.
3. Widen the identifier grammar. A prefix has two or more uppercase letters with no upper bound,
   and a heading identifier can be bare (`PRS-001`) or bracketed (`[ENCRYPT-001]`).
4. Make every pattern match run in linear time, so a hostile spec cannot cause catastrophic
   backtracking.
5. Add the command-line tool with the commands `check`, `new`, `prefix add`, `retire`, `show` and
   `sync`. Each ledger edit keeps the comments, the entry order and the unknown fields of the
   ledger.
6. Package the repository so that `npm install github:cairn-proofs/spec-ids#v<version>` installs a
   working `spec-ids` command, and release `v0.1.0`.

## Capabilities

### New Capabilities

- `identifier-grammar`: the forms of requirement and scenario heading identifiers, their
  equivalence, and the linear-time parsing of spec text.
- `identifier-ledger`: the format of `openspec/spec-ids.yaml`, its failures, and the rules for an
  edit of the ledger.
- `identifier-check`: the identifier rules and the `spec-ids check` command that runs them.
- `identifier-commands`: the commands that query or edit the ledger: `new`, `prefix add`,
  `retire`, `show` and `sync`, and the behavior that all commands share.
- `package-distribution`: the installation from a git tag, the package metadata, and the module
  boundaries that let a later phase run the library inside OpenSpec.

### Modified Capabilities

None. The repository has no main specs.

## Impact

1. New files: `package.json`, `package-lock.json`, `tsconfig.json`, `tsconfig.build.json`, the
   library under `src/`, the command-line code under `src/cli/`, the tests under `test/`, and the
   comparison script `scripts/compare-store.ts`.
2. Changed files: `.gitignore` (build output), `DEVELOPING.md` (setup and checks) and `README.md`
   (installation and commands).
3. New runtime dependencies: `yaml` and `github-slugger`, the two packages that the ported code
   uses. New development dependencies: `typescript` and `@types/node`.
4. A git tag `v0.1.0` on the remote repository `cairn-proofs/spec-ids`.
5. No other repository changes. The moves of `oscal-bindings-specs`, the bindings and
   `cairn-proofs` to this tool have their own issues.
