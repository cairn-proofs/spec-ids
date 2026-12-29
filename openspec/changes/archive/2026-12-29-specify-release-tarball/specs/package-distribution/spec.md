# Spec Delta

## MODIFIED Requirements

### Requirement: PKG-001 Installation from a git tag

A release SHALL be a git tag `v<semver>` of the repository `cairn-proofs/spec-ids`. The command
`npm install github:cairn-proofs/spec-ids#v<version>` SHALL install the library and a working
`spec-ids` command, with no npm registry package. The installation SHALL build the package, so
that no step after the installation is necessary.

#### Scenario: PKG-001.01 Installation in an empty folder

- **WHEN** the user runs `npm install github:cairn-proofs/spec-ids#v0.1.0` in an empty folder
- **THEN** `npx spec-ids --version` writes `0.1.0`
- **AND** `npx spec-ids check` runs the check

## ADDED Requirements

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
