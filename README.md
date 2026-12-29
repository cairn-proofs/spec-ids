# spec-ids

[![CI](https://github.com/cairn-proofs/spec-ids/actions/workflows/build.yml/badge.svg?branch=main)](https://github.com/cairn-proofs/spec-ids/actions/workflows/build.yml)
[![Release](https://img.shields.io/github/v/release/cairn-proofs/spec-ids)](https://github.com/cairn-proofs/spec-ids/releases/latest)
[![Node.js](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fcairn-proofs%2Fspec-ids%2Fmain%2Fpackage.json&query=%24.engines.node&label=node&color=339933&logo=nodedotjs&logoColor=white)](package.json)
[![TypeScript](https://img.shields.io/github/package-json/dependency-version/cairn-proofs/spec-ids/dev/typescript?color=3178C6&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

Create and manage identifiers for requirements and scenarios in OpenSpec projects, and link
GitHub issues to OpenSpec changes.

> [!IMPORTANT]
> **Early development.** Nothing here is ready for use.

## Install

Install the library and the `spec-ids` and `openspec-issue-link` commands from a git tag:

```sh
npm install github:cairn-proofs/spec-ids#v0.2.2
```

The install builds the TypeScript sources, so no step after it is necessary. The package needs
Node.js 22.20 or later.

### Install with mise

To install the `spec-ids` and `openspec-issue-link` commands with
[mise](https://mise.jdx.dev), add this line under
`[tools]` in the `mise.toml` file of the project:

```toml
[tools]
"npm:https://github.com/cairn-proofs/spec-ids/releases/download/v0.2.2/cairn-proofs-spec-ids-0.2.2.tgz" = "latest"
```

Then run `mise install`. The line names the package file of the release `v0.2.2`, which holds
the built sources, so the install runs no build and needs no `allow_builds` option. The
version `latest` has no effect on the release, because the URL selects it. To move to another
release, change `v0.2.2` and `0.2.2` in the URL. mise puts
both commands on the `PATH`, so you can run `spec-ids check` without `npx`. The project needs
Node.js 22.20 or later.

The shorter line `"npm:github:cairn-proofs/spec-ids" = "v0.2.2"` installs the git tag without a
build, and the install has no `dist` directory, so the `spec-ids` command fails.

## Commands

Each command reads the project in the current directory. The ledger is
`openspec/spec-ids.yaml`. Run the command with `npx spec-ids`:

In a new repository, run `spec-ids init` first. It creates the ledger with no prefixes and no
retired identifiers.

```sh
npx spec-ids check
npx spec-ids init
npx spec-ids new WID
npx spec-ids new WID-001
npx spec-ids prefix add RWD --capability widget-rules
npx spec-ids retire WID-002.02 --reason "Merged into WID-002.01"
npx spec-ids show WID-002
npx spec-ids sync
```

1. `check` runs every identifier rule. It writes each failure to standard error and a count
   to standard output. The base ref is `HEAD` unless `--base` names another ref.
2. `init` (`spec-ids init`) creates `openspec/spec-ids.yaml` with `prefixes: {}` and
   `retired: []`, and the `openspec` directory when it does not exist. It refuses to replace
   an existing ledger.
3. `new <PREFIX>` writes the next requirement identifier. `new <PREFIX-NNN>` writes the next
   scenario identifier of that requirement. `new` reads the main specs and the open change specs
   below `openspec/changes/`, not the archived changes. `new` writes no file, so it writes the
   same identifier until a spec has the heading. To get several scenario identifiers for one
   requirement, write the heading of each scenario before you run `new` again.
4. `prefix add` adds a prefix for a capability to the ledger and writes
   `Added prefix <PREFIX> for capability <name>.`.
5. `retire` adds a retired entry with the reason and, when `--replaced-by` is present, the
   replacement. It writes `Retired <ID>.`.
6. `show` writes `live`, `retired` or `unknown` for an identifier, with its headings or its
   retired entry. It exits 0 for each state.
7. `sync` raises `next` of each prefix to one more than its highest live requirement number
   after a merge. It writes `<PREFIX>: next <old> -> <new>` for each change, or
   `next is up to date.`.

`spec-ids --help` and `spec-ids <command> --help` write the usage and exit with status 0.
`spec-ids --version` writes the version.

The exit status is 0 on success, 1 when a rule or a command fails, and 2 on a usage error such
as an unknown command or a malformed identifier. A command that edits the ledger writes the
whole new ledger or nothing.

## openspec-issue-link

`openspec-issue-link` keeps a GitHub issue and an OpenSpec change linked in two records:

1. The issue field on the GitHub issue holds the change name.
2. The `x-github-issue` key in `openspec/changes/<change>/.openspec.yaml` holds the issue as
   `owner/repo#number`.

Set the issue field ID in the top-level `x-github-issue-field` key of `openspec/config.yaml`:

```yaml
x-github-issue-field: 51495396
```

The command searches the project folder and its parents for this file. The `--field-id <n>`
option overrides the key. A command that calls GitHub needs one of these values. It exits with
status 2 when neither value exists.

The command accepts these forms:

```text
openspec-issue-link get <issue>
openspec-issue-link set <issue> <change> [--no-file]
openspec-issue-link issue <change>
openspec-issue-link sync (--issue <issue> | --change <change>)
```

The global options are `--repo owner/name`, `--root <dir>` and `--field-id <n>`. An issue argument
is a number, `owner/repo#number`, or an issue URL such as
`https://github.com/owner/repo/issues/12`. A bare number uses `--repo` or the GitHub repository of
the `origin` remote.

The command uses the first available GitHub token:

1. `GH_TOKEN`.
2. `GITHUB_TOKEN`.
3. The output of `gh auth token`.

The command uses the `openspec` CLI to find active changes. Commands that read changes need
`openspec` on the `PATH`.

The exit status is 0 on success. Status 1 means that `get` or `issue` found no record. Status 2
means a usage error, a missing or invalid field ID, a missing token, a local project failure, or a
failed GitHub call. Status 70 means an unknown option, an option without a value, or an unexpected
error.

## Library

The main entry exports the spec parser, the ledger parser and editor, the rules and the
command logic. A caller passes the files of the working tree and of the base ref as in-memory
maps from path to text:

```ts
import { checkSpecIds } from "@cairn-proofs/spec-ids";

const files = {
  "openspec/spec-ids.yaml": "prefixes:\n  WID:\n    capability: widget-parsing\n    next: 2\nretired: []\n",
  "openspec/specs/widget-parsing/spec.md":
    "### Requirement: WID-001 Widget key form\n\n#### Scenario: WID-001.01 Valid key\n",
};
const base = { "openspec/specs/widget-parsing/spec.md": files["openspec/specs/widget-parsing/spec.md"] };

const failures = checkSpecIds(files, base);
console.log(failures.length === 0 ? "spec identifiers: ok" : failures.join("\n"));
```

`parseSpec`, `parseSpecs`, `parseLedger`, `addPrefix`, `addRetired`, `setNext`, `check`,
`init`, `newId`, `prefixAdd`, `retire`, `show` and `sync` are also exported. The command functions do
no I/O: they return the output lines, the exit status and, when they edit the ledger, the new
ledger text.

## Contribute

[CONTRIBUTING.md](CONTRIBUTING.md) states the rules for a change. [DEVELOPING.md](DEVELOPING.md)
describes the setup.

## License

MIT License. See [LICENSE](LICENSE).
