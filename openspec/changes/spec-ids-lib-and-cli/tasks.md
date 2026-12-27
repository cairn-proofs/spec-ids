# Tasks

## 1. Package setup

- [x] 1.1 Create `package.json` with the fields and scripts of
  [Package layout](design.md#package-layout), the runtime dependencies `yaml` 2.9.1 and
  `github-slugger` 2.0.0, and the development dependencies `typescript` 7.0.2 and `@types/node`
  22.20.8, all pinned exactly. Verify that `npm install` exits 0 and writes `package-lock.json`.
- [x] 1.2 Create `tsconfig.json` and `tsconfig.build.json` with the options of
  [Technology stack](design.md#technology-stack), a placeholder `src/index.ts` that imports a
  placeholder `src/ids.ts` with a `.ts` extension, and add `dist/` and `node_modules/` to
  `.gitignore`. Verify that `npm run build` writes `dist/index.js` whose import ends in `.js`, and
  that `git status --short` lists no file below `dist/` or `node_modules/`.
- [x] 1.3 Add Node.js 22.20 or later to the requirements of `DEVELOPING.md`, and replace the line
  "The repository has no build or test command yet" with the commands `npm ci`, `npm run build`,
  `npm run typecheck` and `npm test`. Verify that each command in the file runs as written.

## 2. Identifier grammar

- [x] 2.1 Port `canonical`, `render` and the identifier patterns from `scripts/spec-ids.ts` of
  `oscal-bindings-specs` at `6060c93` to `src/ids.ts`, with the prefix `[A-Z]{2,}` and the
  bracketed heading form of [Identifier grammar](design.md#identifier-grammar). Verify with
  `npm run typecheck`.
- [x] 2.2 Port `proseLines`, `withoutCode`, `anchors`, `SPEC_PATH` and `LINK` from
  `scripts/spec-markdown.ts` at `6060c93` to `src/markdown.ts`, with the three replacements of
  [Linear-time matching](design.md#linear-time-matching). Verify with `npm run typecheck`.
- [x] 2.3 Port `parseSpec` to `src/spec.ts`, add `line` to `Heading`, and add `parseSpecs`.
  Verify with `npm run typecheck`.
- [x] 2.4 Write the heading fixtures `test/fixtures/headings/<repository>.txt` for the six
  repositories of [Context](design.md#context) from their local checkouts below
  `/Users/dfk/workplace/cairn-proofs/`, as [Tests](design.md#tests) item 4 states. Verify that the
  line count of each fixture, without its comment line, equals the `grep` count of heading lines
  in the main specs of that checkout.
- [x] 2.5 Write `test/grammar.test.ts` with each scenario of `specs/identifier-grammar/spec.md`
  except `IDG-004.01` and `IDG-005.02`, which need the rules of task 4.3. Add a
  test that parses each fixture line with no heading failure, and the hostile-line tests of
  [Linear-time matching](design.md#linear-time-matching). Verify that
  `node --test test/grammar.test.ts` passes.

## 3. Ledger

- [x] 3.1 Port `parseLedger` and `isRetired` to `src/ledger.ts` without the `contractStore`
  parameter, with the prefix pattern `^[A-Z]{2,}$`, `reason` and `fields` in the entries, and
  `ledgerExists`. Verify with `npm run typecheck`.
- [x] 3.2 Write `src/ledger-edit.ts` with `setNext`, `addPrefix` and `addRetired` as
  [Ledger edits](design.md#ledger-edits) states. Verify with `npm run typecheck`.
- [x] 3.3 Write `test/ledger.test.ts` with each scenario of `specs/identifier-ledger/spec.md`
  except `LDG-001.01` and `LDG-003.04`, which need the rules of task 4.3. Use
  a fixture ledger with comments, folded `reason` values, flow entries and `implemented-by`
  fields, a ledger with no final newline, a ledger with a flow collection with entries, and a
  ledger with `next: 1000000000000000` that `parseLedger` rejects in less than one second. For each edit, check that the old lines stay in order and that only the lines of the
  edit are new. Verify that `node --test test/ledger.test.ts` passes.

## 4. Rules

- [x] 4.1 Port `checkSpecIds` to `src/rules.ts` without the `store` parameter and the contract
  store rules, add the base requirement check of [Rule behavior](design.md#rule-behavior), and
  add `citations`. Verify with `npm run typecheck`.
- [x] 4.2 Port `readRepository` and `readBase` to `src/repo.ts`, with the `./` path of
  [Base ref](design.md#base-ref). Verify with `npm run typecheck`.
- [x] 4.3 Write `test/rules.test.ts` with the 39 fixture scenarios of the store's self-test that
  are not `STO-061` scenarios, with the store's fixture and needles. Add `IDG-004.01`,
  `IDG-005.02`, `LDG-001.01`, `LDG-003.04`, and each scenario of `specs/identifier-check/spec.md`
  that they do not cover and that needs no process. Verify that
  `node --test test/rules.test.ts` passes.

## 5. Command logic

- [x] 5.1 Write `src/commands/check.ts`, `new.ts`, `prefix-add.ts`, `retire.ts`, `show.ts` and
  `sync.ts` with the interface of [Modules](design.md#modules) and the behavior of
  [Commands](design.md#commands), and export every library module from `src/index.ts`. Verify with
  `npm run typecheck`.
- [x] 5.2 Write `test/commands.test.ts` with each scenario of `specs/identifier-commands/spec.md`
  that needs no process, on the command functions. Verify that
  `node --test test/commands.test.ts` passes.

## 6. Command-line tool

- [x] 6.1 Write `src/cli/main.ts`, `src/cli/run.ts` and `src/cli/commands/*.ts` as
  [Command startup](design.md#command-startup), [Input validation](design.md#input-validation)
  and [Errors](design.md#errors) state, with the atomic ledger write. Verify that
  `npm run build` passes and that `node dist/cli/main.js --version` writes `0.1.0`.
- [x] 6.2 Write `test/cli.test.ts` and `test/package.test.ts` as [Tests](design.md#tests) item 2
  states, with a case that `spec-ids check --bogus` loads no module of `src/` other than
  `src/cli/main.ts`. Cover the scenarios of `specs/identifier-check/spec.md` and
  `specs/identifier-commands/spec.md` that need a process, and each scenario of
  `specs/package-distribution/spec.md` except `PKG-001.01`, which task 8.3 covers. Verify that
  `node --test test/cli.test.ts test/package.test.ts` passes.
- [x] 6.3 Add to `README.md` the installation command, each command with its options and exit
  statuses, and an example of the library call on in-memory file maps. Verify that each command in
  `README.md` runs as written in a temporary git repository with a ledger.

## 7. Store parity

- [x] 7.1 Write `scripts/compare-store.ts` as [Tests](design.md#tests) item 3 states, and add its
  call to `DEVELOPING.md`. Verify that
  `npm run build && node scripts/compare-store.ts /Users/dfk/workplace/cairn-proofs/oscal-bindings-specs 6060c93`
  exits 0 and reports each case as equal.

## 8. Release

- [x] 8.1 Commit the files that this change adds or changes, including
  `openspec/changes/spec-ids-lib-and-cli/` without its `.kiro/` folder. Do not commit the files
  that were untracked or changed before the change: `.agents/`, `.claude/`, `.kiro/`, `mise.toml`,
  `openspec/specs/.gitkeep`, `openspec/changes/archive/.gitkeep` and `openspec/config.yaml`. Push
  the branch `2-build-the-spec-ids-library-and-command-line-tool` to `origin`. Verify that
  `git status --short` lists only those files and that
  `git rev-parse HEAD` equals `git rev-parse origin/2-build-the-spec-ids-library-and-command-line-tool`.
- [x] 8.2 Create the annotated tag `v0.1.0` on `HEAD` and push it to `origin`, as
  [Release](design.md#release) states. Verify that `git ls-remote --tags origin v0.1.0` lists the
  tag. The tag `v0.1.0` stays published and unmoved on `79c6205`. The review fixes and tests came
  after it, so the release is the annotated tag `v0.1.1` on `750e1cf`, pushed by the user and
  listed by `git ls-remote --tags origin v0.1.1`.
- [x] 8.3 In an empty temporary folder, run `npm install github:cairn-proofs/spec-ids#v0.1.0`.
  Verify that `npx spec-ids --version` writes `0.1.0`, and that `npx spec-ids check` writes
  `[ledger] openspec/spec-ids.yaml does not exist.` and exits with status 1.
  The check ran against `#v0.1.1`. The `version` field of `package.json` is `0.1.0` at that
  commit, so `--version` wrote `0.1.0`; `check` wrote the failure and exited 1.

## Workflow follow-up

- The archive of this change creates `openspec/spec-ids.yaml` with these prefixes: `IDG` for
  `identifier-grammar` with `next: 7`, `LDG` for `identifier-ledger` with `next: 5`, `CHK` for
  `identifier-check` with `next: 14`, `CMD` for `identifier-commands` with `next: 10`, and `PKG`
  for `package-distribution` with `next: 5`, and `retired: []`.
- The pull request merges with a merge commit, so that the tag `v0.1.1` stays in the history of
  `main`.
