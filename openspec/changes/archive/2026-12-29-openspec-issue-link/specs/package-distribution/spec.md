# Spec Delta

## MODIFIED Requirements

### Requirement: PKG-001 Installation from a git tag

A release SHALL be a git tag `v<semver>` of the repository `cairn-proofs/spec-ids`. The command
`npm install github:cairn-proofs/spec-ids#v<version>` SHALL install the library, a working
`spec-ids` command and a working `openspec-issue-link` command, with no npm registry package. The
installation SHALL build the package, so that no step after the installation is necessary.

#### Scenario: PKG-001.01 Installation in an empty folder

- **WHEN** the user runs `npm install github:cairn-proofs/spec-ids#v0.1.0` in an empty folder
- **THEN** `npx spec-ids --version` writes `0.1.0`
- **AND** `npx spec-ids check` runs the check

#### Scenario: PKG-001.02 Second command

- **WHEN** the user installs a release that has the `openspec-issue-link` command in an empty
  folder
- **THEN** `npx openspec-issue-link set 12` writes the usage of `openspec-issue-link` on standard
  error and exits with status 2

### Requirement: PKG-004 Command startup loads one command

The entry of the `spec-ids` command-line tool SHALL load no YAML parser and no command code before
it parses the arguments. It SHALL load the code of only the command that runs, when that command
runs.

#### Scenario: PKG-004.01 Help

- **WHEN** the user runs `spec-ids --help`
- **THEN** the tool loads no YAML parser and no command code
