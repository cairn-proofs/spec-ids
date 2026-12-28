# Spec Delta

## MODIFIED Requirements

### Requirement: CMD-001 Shared command behavior

Each command SHALL read the project in the current directory. A command other than `check` and
`init` SHALL fail when the ledger does not exist or has a `[ledger]` failure. A command that fails
SHALL write each failure as one line on standard error, exit with status 1 and leave the ledger
unchanged. A command that edits the ledger SHALL write the whole new ledger or nothing.

#### Scenario: CMD-001.01 Command without a ledger

- **WHEN** the project has no `openspec/spec-ids.yaml`
- **AND** the user runs `spec-ids show PRS-001`
- **THEN** the command writes `[ledger] openspec/spec-ids.yaml does not exist.` on standard error
- **AND** exits with status 1

#### Scenario: CMD-001.02 Ledger with a failure

- **WHEN** the ledger has a prefix entry without `next`
- **AND** the user runs `spec-ids prefix add OUT --capability widget-output`
- **THEN** the command writes the `[ledger]` failure, exits with status 1 and leaves the ledger
  unchanged

## ADDED Requirements

### Requirement: CMD-010 Create the ledger

`spec-ids init` SHALL create the ledger with an empty `prefixes` map and an empty `retired` list,
and write `Created openspec/spec-ids.yaml.`. It SHALL create the `openspec` directory when that
directory does not exist. As [CMD-001] states, a missing ledger is not a failure of `init`. The
command SHALL fail when the file `openspec/spec-ids.yaml` exists, also with a `[ledger]` failure.
Then it SHALL write `openspec/spec-ids.yaml already exists.`

#### Scenario: CMD-010.01 Project without a ledger

- **WHEN** the project has the directory `openspec` and no `openspec/spec-ids.yaml`
- **AND** the user runs `spec-ids init`
- **THEN** `openspec/spec-ids.yaml` holds `prefixes: {}` and `retired: []`
- **AND** the command writes `Created openspec/spec-ids.yaml.` and exits with status 0

#### Scenario: CMD-010.02 Check after init

- **WHEN** the project has no main spec and no `openspec/spec-ids.yaml`
- **AND** the user runs `spec-ids init` and then `spec-ids check`
- **THEN** `spec-ids check` writes `spec identifiers: ok` and exits with status 0

#### Scenario: CMD-010.03 Project without an openspec directory

- **WHEN** the project has no directory `openspec`
- **AND** the user runs `spec-ids init`
- **THEN** `openspec/spec-ids.yaml` exists and causes no `[ledger]` failure

#### Scenario: CMD-010.04 Existing ledger

- **WHEN** `openspec/spec-ids.yaml` exists
- **AND** the user runs `spec-ids init`
- **THEN** the command writes `openspec/spec-ids.yaml already exists.` on standard error and exits
  with status 1
- **AND** `openspec/spec-ids.yaml` is unchanged

#### Scenario: CMD-010.05 Existing ledger with a failure

- **WHEN** `openspec/spec-ids.yaml` is not valid YAML
- **AND** the user runs `spec-ids init`
- **THEN** the command writes `openspec/spec-ids.yaml already exists.` and exits with status 1
- **AND** `openspec/spec-ids.yaml` is unchanged
