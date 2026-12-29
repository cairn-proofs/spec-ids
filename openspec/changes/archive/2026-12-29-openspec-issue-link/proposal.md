# Proposal

## Why

`openspec-issue-link` links a GitHub issue to the name of its OpenSpec change (issue #26). Its
source is `tools/openspec-issue-link/` in cairn-commons. That copy is hard to adopt outside
cairn-proofs:

1. It ships as TypeScript source. A user runs `npm ci` in the tool folder and puts its `bin` on
   the `PATH`. The launcher runs `src/cli.ts` through `tsx`. No built release exists that mise or
   npm can install.
2. `src/cli.ts` hard-codes `DEFAULT_FIELD_ID = 51495396`, the "Openspec change" issue field of the
   cairn-proofs organization. Another organization must give `--field-id` on each call.
3. It needs Node.js 24.2 or later (`engines`, and `import.meta.main` in `src/cli.ts`). `spec-ids`
   needs Node.js 22.20 or later.
4. It depends on `@octokit/core`, but it calls only `octokit.request(route, params)`.

A separate repository for the tool adds one more CI, release process, set of dependency updates
and token scope. This package already has all of them.

## What Changes

1. The package `@cairn-proofs/spec-ids` gets a second command, `openspec-issue-link`, as a second
   `bin` entry. The command name stays the same, so the `link-issue` lifecycle action of the
   `cairn-spec-driven` preset does not change. One package, not two: npm cannot install a
   subfolder of a git repository, so a second package breaks
   `npm install github:cairn-proofs/spec-ids#<tag>` (issue #26).
2. The build compiles the command into `dist` with the rest of the package. The command uses the
   entry pattern of `spec-ids`, so it runs on Node.js 22.20.
3. The built-in `fetch` of Node.js replaces `@octokit/core`. The package gets no new runtime
   dependency. The tool also uses `yaml`, which the package already has at the same version
   (2.9.1).
4. The subcommands `set`, `get`, `issue` and `sync` keep the behavior of the cairn-commons
   version. The field ID comes from the project configuration instead of a hard-coded value.
   The project sets it in the top-level key `x-github-issue-field` of `openspec/config.yaml`.
   `--field-id` stays as an override. No default exists: a command that calls GitHub without a
   field ID exits with status 2 and names where to set it. Decision of the maintainer for
   issue #26: the value is versioned with the project, next to the `x-github-issue` key of each
   change, and OpenSpec 2.4.2 accepts the unknown key.
5. The tests of the tool move to `test/`, and `npm run check` runs them.
6. `README.md` describes the command. The repository description covers both commands (issue
   #26). The `description` of `package.json` and the first line of `AGENTS.md` hold the same
   sentence as the repository description, so they change with it.

## Capabilities

### New Capabilities

- `issue-link`: the `openspec-issue-link` command. It keeps the GitHub issue field of an issue
  and the `x-github-issue` key of a change's `.openspec.yaml` in step.

### Modified Capabilities

- `package-distribution`: PKG-001 states that the installation from a git tag gives a working
  `openspec-issue-link` command in addition to `spec-ids`.

## Impact

1. New source under `src/issue-link/` and a new entry `src/issue-link/main.ts`, built to
   `dist/issue-link/main.js`.
2. `package.json`: a second `bin` entry, a new `description`. `dependencies` stays
   `github-slugger` and `yaml`.
3. New tests under `test/issue-link/`. `npm test` and `npm run check` run them.
4. `README.md`, `AGENTS.md` and the GitHub repository description of `cairn-proofs/spec-ids`.
5. The archive adds the prefix of `issue-link` to `openspec/spec-ids.yaml` and adds the new main
   spec `openspec/specs/issue-link/spec.md`.
6. Out of scope (issue #26): the removal of the tool from cairn-commons and from
   `cairn-proofs/openspec`, and the change of their install text. Separate issues in those
   repositories do that after a release includes the command.
