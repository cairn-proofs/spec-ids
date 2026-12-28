## ADDED Requirements

### Requirement: CMD-011 Help after a command

This requirement applies when the first argument is `prefix` or a command of the usage, and an
argument `--help` comes before the first `--` argument. The commands of the usage are `check`,
`init`, `new`, `prefix add`, `retire`, `show` and `sync`. The tool SHALL write the usage that
`spec-ids --help` writes [CMD-002] on standard output and exit with status 0. It SHALL write
nothing on standard error, SHALL NOT check the other arguments and SHALL NOT run the command. This requirement takes precedence over [CMD-002] for the argument
`--help`.

#### Scenario: CMD-011.01 Help after new

- **WHEN** the user runs `spec-ids new --help`
- **THEN** the tool writes the usage that `spec-ids --help` writes on standard output
- **AND** writes nothing on standard error and exits with status 0

#### Scenario: CMD-011.02 Help after other arguments

- **WHEN** the user runs `spec-ids retire WID-001 --help`
- **THEN** the tool writes the usage on standard output, exits with status 0 and leaves the ledger
  unchanged

#### Scenario: CMD-011.03 Help without a ledger

- **WHEN** the project has no `openspec/spec-ids.yaml`
- **AND** the user runs `spec-ids show --help`
- **THEN** the tool writes the usage on standard output and exits with status 0

#### Scenario: CMD-011.04 Help after prefix

- **WHEN** the user runs `spec-ids prefix --help`
- **THEN** the tool writes the usage on standard output and exits with status 0

#### Scenario: CMD-011.05 Help after a double dash

- **WHEN** the user runs `spec-ids new -- --help`
- **THEN** the tool exits with status 2
- **AND** writes nothing on standard output and writes the usage on standard error

#### Scenario: CMD-011.06 Help after an unknown command

- **WHEN** the user runs `spec-ids list --help`
- **THEN** the tool exits with status 2
- **AND** writes nothing on standard output and writes the usage on standard error
