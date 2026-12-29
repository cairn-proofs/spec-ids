# package-distribution Specification

## Purpose

Defines how a project installs the `spec-ids` library and command, the package metadata, and the
module boundaries that let another program run the library.

## Requirements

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

### Requirement: PKG-002 Package metadata

The package SHALL declare the license `MIT` and the Node.js version `>=22.20.0` in `engines`.

#### Scenario: PKG-002.01 Metadata

- **WHEN** a user reads `package.json` of the installed package
- **THEN** `license` is `MIT` and `engines.node` is `>=22.20.0`

### Requirement: PKG-003 Library without the command-line tool

The main entry of the package SHALL export the spec parser, the ledger parser and editor, the
rules and the command logic. The library SHALL take the files of the working tree and of the base
ref as in-memory maps from path to text. No library module SHALL import the command-line code or a
package of OpenSpec.

#### Scenario: PKG-003.01 Import of the library

- **WHEN** a program imports the main entry of the package and runs the check on in-memory file
  maps
- **THEN** the program gets the failures without a file read, a git command or a load of the
  command-line code

### Requirement: PKG-004 Command startup loads one command

The entry of the `spec-ids` command-line tool SHALL load no YAML parser and no command code before
it parses the arguments. It SHALL load the code of only the command that runs, when that command
runs.

#### Scenario: PKG-004.01 Help

- **WHEN** the user runs `spec-ids --help`
- **THEN** the tool loads no YAML parser and no command code

### Requirement: PKG-005 Package file of a release

The GitHub release of the tag `v<version>` SHALL have the package file
`cairn-proofs-spec-ids-<version>.tgz`. The file SHALL hold the built `dist` folder. Its
`package.json` SHALL name the package `@cairn-proofs/spec-ids` and SHALL have `<version>` as the
version.

#### Scenario: PKG-005.01 Content of the package file

- **WHEN** the user downloads the package file of the release `v0.2.2` and lists its content
- **THEN** the file name is `cairn-proofs-spec-ids-0.2.2.tgz`
- **AND** the list has `package/dist/index.js`
- **AND** `package/package.json` has the name `@cairn-proofs/spec-ids` and the version `0.2.2`

### Requirement: PKG-006 Attestation of the package file

The package file of a release SHALL have a build provenance attestation. The attestation SHALL
bind the file to the repository `cairn-proofs/spec-ids`.

#### Scenario: PKG-006.01 Verification

- **WHEN** the user runs `gh attestation verify <file> --repo cairn-proofs/spec-ids` for the
  package file of a release
- **THEN** the command exits with status 0
