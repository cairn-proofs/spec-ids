# identifier-ledger Specification

## Purpose

Defines the ledger `openspec/spec-ids.yaml`, which records the prefix of each capability, the next
free requirement number of each prefix, and each retired identifier.

## Requirements

### Requirement: LDG-001 Ledger file

The ledger SHALL be the file `openspec/spec-ids.yaml` below the project root. When the file does
not exist, the failure is `[ledger] openspec/spec-ids.yaml does not exist.` The library SHALL tell a
program that the ledger does not exist. The program does not need to read the failure text.

#### Scenario: LDG-001.01 Missing ledger

- **WHEN** a project has main specs and no file `openspec/spec-ids.yaml`
- **THEN** the identifier check reports `[ledger] openspec/spec-ids.yaml does not exist.`

#### Scenario: LDG-001.02 Library caller without a ledger

- **WHEN** a program gives the library a file map that has no `openspec/spec-ids.yaml`
- **THEN** the library tells the program that no ledger exists

### Requirement: LDG-002 Prefix entries

The ledger SHALL be a YAML mapping with the key `prefixes`. Its value maps each prefix to an
entry with these fields:

1. `capability`: the name of the capability, a string.
2. `next`: the next free requirement number of the prefix, a positive integer.

A prefix SHALL be two or more uppercase ASCII letters. `next` SHALL be at most `99999`. The rules
SHALL ignore the other fields of an entry.

#### Scenario: LDG-002.01 Valid prefix entry

- **WHEN** the ledger maps `WID` to `{ capability: widget-parsing, next: 7 }`
- **THEN** the ledger causes no failure

#### Scenario: LDG-002.02 Unknown field

- **WHEN** the entry of `WID` also has the field `implemented-by: binding`
- **THEN** the ledger causes no failure

#### Scenario: LDG-002.03 Long prefix

- **WHEN** the ledger maps `PIPELINE` to `{ capability: pipeline, next: 15 }`
- **THEN** the ledger causes no failure

#### Scenario: LDG-002.04 Entry without next

- **WHEN** the entry of `OUT` has a capability and no `next`
- **THEN** the failure
  `[ledger] openspec/spec-ids.yaml: prefix entry "OUT" needs a capability and a positive integer next.`
  occurs

#### Scenario: LDG-002.05 No prefixes map

- **WHEN** the ledger has no key `prefixes`
- **THEN** the failure `[ledger] openspec/spec-ids.yaml has no prefixes map.` occurs

#### Scenario: LDG-002.06 Not YAML

- **WHEN** the ledger is not valid YAML
- **THEN** a failure starts with `[ledger] openspec/spec-ids.yaml is not valid YAML: ` and gives the
  message of the YAML parser

#### Scenario: LDG-002.07 Next above the bound

- **WHEN** the entry of `OUT` has `next: 1000000000000000`
- **THEN** the failure
  `[ledger] openspec/spec-ids.yaml: prefix entry "OUT" needs a capability and a positive integer next.`
  occurs
- **AND** the check ends in less than one second

### Requirement: LDG-003 Retired entries

The ledger SHALL have the key `retired`. Its value is a list of entries with these fields:

1. `id`: the retired identifier, which [IDG-004] compares.
2. `reason`: a string that is not empty.
3. `replaced_by`: optional, the identifier that took the place of the retired identifier.

A retired requirement SHALL also retire each of its scenarios. The rules SHALL ignore the other
fields of an entry.

#### Scenario: LDG-003.01 No retired list

- **WHEN** the ledger has the key `prefixes` and no key `retired`
- **THEN** the failure `[ledger] openspec/spec-ids.yaml has no retired list.` occurs

#### Scenario: LDG-003.02 Entry without a reason

- **WHEN** the retired list holds `{ id: WID-004 }`
- **THEN** the failure
  `[ledger] openspec/spec-ids.yaml: retired entry {"id":"WID-004"} needs a well-formed id and a reason.`
  occurs

#### Scenario: LDG-003.03 Malformed replaced_by

- **WHEN** the retired list holds `{ id: WID-004, reason: moved, replaced_by: later }`
- **THEN** the failure
  `[ledger] openspec/spec-ids.yaml: replaced_by of WID-004 is not a well-formed identifier.`
  occurs

#### Scenario: LDG-003.04 Scenario of a retired requirement

- **WHEN** the ledger retires `WID-004`
- **AND** a document cites `[WID-004.01]`
- **THEN** the citation causes no failure

### Requirement: LDG-004 Ledger edits keep the file

A command that edits the ledger SHALL change only the text of the entries that it adds or
changes. The comments, the order of the entries, the layout of the other entries and the fields
that the tool does not know SHALL stay the same. The edited ledger SHALL be valid YAML. A command
that adds an entry SHALL refuse, write nothing and exit with status 1 when `prefixes` or
`retired` is a flow collection with entries, with the message
`openspec/spec-ids.yaml: <key> is a flow collection with entries; edit it by hand.`

#### Scenario: LDG-004.01 Edit of a ledger with comments

- **WHEN** a command adds a retired entry to a ledger with comments, folded `reason` values and
  `implemented-by` fields
- **THEN** each line of the old ledger is in the new ledger in the same order
- **AND** the only new lines are the lines of the added entry

#### Scenario: LDG-004.02 Empty collections

- **WHEN** the ledger holds `prefixes: {}` and `retired: []`
- **AND** a command adds a prefix entry and then a retired entry
- **THEN** the ledger holds the two entries and causes no `[ledger]` failure

#### Scenario: LDG-004.03 Change of next

- **WHEN** a command sets `next` of `PRS` from `29` to `31`
- **THEN** the only changed line of the ledger is the `next` line of `PRS`

#### Scenario: LDG-004.04 Flow collection with entries

- **WHEN** the ledger holds `retired: [ { id: WID-004, reason: moved } ]`
- **AND** the user runs `spec-ids retire WID-005 --reason x`
- **THEN** the command writes
  `openspec/spec-ids.yaml: retired is a flow collection with entries; edit it by hand.` and exits
  with status 1
- **AND** the ledger is unchanged
