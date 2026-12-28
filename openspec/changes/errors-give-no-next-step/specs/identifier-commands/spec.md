# Spec Delta

## MODIFIED Requirements

### Requirement: CMD-003 Next requirement identifier

`spec-ids new <PREFIX>` SHALL write `<PREFIX>-<number>` in the form of [IDG-004]. The number
is the largest of these values:

1. `next` of the prefix.
2. One more than the highest number of the prefix in the main specs and in the open change specs.
   An open change is a directory below `openspec/changes/` other than `archive`.
3. One more than the highest retired number of the prefix.

The command SHALL NOT write a file. It fails when the ledger has no such prefix.

#### Scenario: CMD-003.01 Ledger value

- **WHEN** `next` of `PRS` is `29` and no spec has `PRS-029` or higher
- **THEN** `spec-ids new PRS` writes `PRS-029`

#### Scenario: CMD-003.02 Requirement in an open change

- **WHEN** `next` of `PRS` is `29`
- **AND** the file `openspec/changes/add-x/specs/document-parsing/spec.md` has the heading
  `### Requirement: PRS-030 Parse a stream`
- **THEN** `spec-ids new PRS` writes `PRS-031`

#### Scenario: CMD-003.03 Archived change

- **WHEN** only a file below `openspec/changes/archive/` has the heading `PRS-040`
- **AND** `next` of `PRS` is `29`
- **THEN** `spec-ids new PRS` writes `PRS-029`

#### Scenario: CMD-003.04 Unknown prefix

- **WHEN** the ledger has no prefix `XYZ`
- **THEN** `spec-ids new XYZ` writes this line on standard error:
  `prefix XYZ is not in openspec/spec-ids.yaml. Run spec-ids prefix add XYZ --capability <name> first.`
- **AND** exits with status 1

#### Scenario: CMD-003.05 No write

- **WHEN** the user runs `spec-ids new PRS`
- **THEN** each file of the project is unchanged

### Requirement: CMD-004 Next scenario identifier

`spec-ids new <PREFIX-NNN>` SHALL write the identifier of the next scenario of that requirement.
Its number is one more than the highest scenario number of the requirement. The command reads
the main specs, the open change specs of [CMD-003] and the retired entries. When no scenario
exists, the number is `01`.
The command SHALL NOT write a file. It fails when the requirement is retired, or when no main spec
and no open change spec has the requirement.

#### Scenario: CMD-004.01 Next after a retired scenario

- **WHEN** the main specs have `PRS-001.01` and `PRS-001.02` and the ledger retires `PRS-001.03`
- **THEN** `spec-ids new PRS-001` writes `PRS-001.04`

#### Scenario: CMD-004.02 New requirement of an open change

- **WHEN** only an open change spec has the requirement `PRS-030` with the scenario `PRS-030.01`
- **THEN** `spec-ids new PRS-030` writes `PRS-030.02`

#### Scenario: CMD-004.03 Requirement without scenarios

- **WHEN** the main specs have the requirement `PRS-002` and no scenario of it
- **THEN** `spec-ids new PRS-002` writes `PRS-002.01`

#### Scenario: CMD-004.04 Retired requirement

- **WHEN** the ledger retires `PRS-004`
- **THEN** `spec-ids new PRS-004` writes `requirement PRS-004 is retired.` on standard error and
  exits with status 1

#### Scenario: CMD-004.05 Unknown requirement

- **WHEN** no spec has `PRS-099` and the ledger does not retire it
- **THEN** `spec-ids new PRS-099` writes this line on standard error:
  `requirement PRS-099 is not in the main specs or in an open change spec. Add its heading to a spec below openspec/changes/<change>/specs/ and run the command again.`
- **AND** exits with status 1
