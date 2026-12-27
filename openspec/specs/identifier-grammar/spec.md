# identifier-grammar Specification

## Purpose

Defines the identifiers on the requirement and scenario headings of OpenSpec specs, how two
identifiers compare, and the limits on the time to parse spec text.

## Requirements

### Requirement: IDG-001 Requirement heading identifier

The text of a requirement heading (`### Requirement: <text>`) SHALL start with a requirement
identifier in one of these forms, then a space and a character that is not a space:

1. Bare: `PREFIX-NNN`.
2. Bracketed: `[PREFIX-NNN]`.

`PREFIX` is two or more uppercase ASCII letters, with no upper bound. `NNN` is three or more
digits with no extra leading zero. The number zero (`000`) is accepted, as the store's checker
accepts it. A heading without such an identifier fails with
`[requirement-id] <file>: requirement heading "<text>" has no well-formed identifier.`

#### Scenario: IDG-001.01 Bare form

- **WHEN** a spec has the heading `### Requirement: PRS-001 Parse a document`
- **THEN** the heading has the identifier `PRS-001` with the prefix `PRS`
- **AND** the heading causes no failure

#### Scenario: IDG-001.02 Bracketed form

- **WHEN** a spec has the heading `### Requirement: [ENCRYPT-001] TLS 1.2+ for all data in transit`
- **THEN** the heading has the identifier `ENCRYPT-001` with the prefix `ENCRYPT`
- **AND** the heading causes no failure

#### Scenario: IDG-001.03 Heading without an identifier

- **WHEN** the spec `openspec/specs/widget-parsing/spec.md` has the heading
  `### Requirement: Widget key form`
- **THEN** the failure
  `[requirement-id] openspec/specs/widget-parsing/spec.md: requirement heading "Widget key form" has no well-formed identifier.`
  occurs

#### Scenario: IDG-001.04 Number with fewer than three digits

- **WHEN** a spec has the heading `### Requirement: WID-2 Widget key form`
- **THEN** a `[requirement-id]` failure names the heading `"WID-2 Widget key form"`

#### Scenario: IDG-001.05 Prefix of one letter

- **WHEN** a spec has the heading `### Requirement: W-001 Widget key form`
- **THEN** a `[requirement-id]` failure names the heading `"W-001 Widget key form"`

#### Scenario: IDG-001.06 Number with four digits

- **WHEN** a spec has the heading `### Requirement: WID-1000 Widget key form`
- **THEN** the heading has the identifier `WID-1000`
- **AND** the heading causes no failure

#### Scenario: IDG-001.07 Number zero

- **WHEN** a spec has the heading `### Requirement: WID-000 Widget key form`
- **THEN** the heading has the identifier `WID-000`
- **AND** the heading causes no failure

### Requirement: IDG-002 Scenario heading identifier

The text of a scenario heading (`#### Scenario: <text>`) SHALL start with a scenario identifier
in one of these forms, then a space and a character that is not a space:

1. Bare: `PREFIX-NNN.MM`.
2. Bracketed: `[PREFIX-NNN.MM]`.

`PREFIX-NNN` follows [IDG-001]. `MM` is two or more digits with no extra leading zero. The number
zero (`00`) is accepted. A heading
without such an identifier fails with
`[scenario-id] <file>: scenario heading "<text>" has no well-formed identifier.`

#### Scenario: IDG-002.01 Bare form

- **WHEN** a spec has the heading `#### Scenario: WID-002.01 Valid key` below the requirement
  `WID-002`
- **THEN** the heading has the identifier `WID-002.01`
- **AND** the heading causes no failure

#### Scenario: IDG-002.02 Bracketed form

- **WHEN** a spec has the heading `#### Scenario: [ENCRYPT-001.01] Producer push over TLS` below
  the requirement `ENCRYPT-001`
- **THEN** the heading has the identifier `ENCRYPT-001.01`
- **AND** the heading causes no failure

#### Scenario: IDG-002.03 Number with one digit

- **WHEN** a spec has the heading `#### Scenario: WID-002.1 Valid key`
- **THEN** a `[scenario-id]` failure names the heading `"WID-002.1 Valid key"`

#### Scenario: IDG-002.04 Extra leading zero

- **WHEN** a spec has the heading `#### Scenario: WID-002.001 Valid key`
- **THEN** a `[scenario-id]` failure names the heading `"WID-002.001 Valid key"`

#### Scenario: IDG-002.05 Number with three digits

- **WHEN** a spec has the heading `#### Scenario: WID-002.100 Valid key` below the requirement
  `WID-002`
- **THEN** the heading causes no failure

#### Scenario: IDG-002.06 Number zero

- **WHEN** a spec has the heading `#### Scenario: WID-002.00 Valid key` below the requirement
  `WID-002`
- **THEN** the heading causes no failure

### Requirement: IDG-003 Scenario under its requirement

The requirement part of a scenario identifier SHALL be the identifier of the nearest requirement
heading above the scenario heading. Else the failure is
`[scenario-parent] <file>: scenario heading "<text>" is under <requirement>.`, where
`<requirement>` is the identifier of that requirement, or `no identified requirement` when no
requirement heading above it has an identifier.

#### Scenario: IDG-003.01 Scenario under another requirement

- **WHEN** the heading `#### Scenario: WID-003.02 Misplaced` is below the requirement `WID-002`
- **THEN** a `[scenario-parent]` failure contains `"WID-003.02 Misplaced" is under WID-002`

#### Scenario: IDG-003.02 Scenario above all requirements

- **WHEN** the heading `#### Scenario: WID-001.01 Missing key` is above each requirement heading of
  its spec
- **THEN** a `[scenario-parent]` failure contains `is under no identified requirement`

### Requirement: IDG-004 Equivalent identifiers

Two identifiers with the same prefix and the same numbers SHALL be one identifier, whatever the
count of leading zeros. Thus `WID-2` and `WID-002` are one identifier, and a heading or a citation
may write it as `[WID-002]`. The brackets belong to the form of a heading or a citation. A ledger
`id` or `replaced_by`, and an identifier argument of a command, take the bare form. Each message
SHALL show an identifier in the published form: a requirement number of at least three digits and
a scenario number of at least two digits, for example `WID-002.01`.

#### Scenario: IDG-004.01 Ledger entry with an unpadded number

- **WHEN** the ledger retires `WID-4`
- **AND** a spec has the heading `### Requirement: WID-004 Widget size`
- **THEN** a `[retired-reuse]` failure names the retired identifier `WID-004`

#### Scenario: IDG-004.02 Bracketed form in the ledger

- **WHEN** the retired list holds `{ id: "[WID-004]", reason: moved }`
- **THEN** the failure
  `[ledger] openspec/spec-ids.yaml: retired entry {"id":"[WID-004]","reason":"moved"} needs a well-formed id and a reason.`
  occurs

### Requirement: IDG-005 Code is not spec text

A fenced code block starts at a line that starts with ```` ``` ```` or `~~~` after optional
white space, and ends at the next such line. A line in a fenced code block SHALL NOT be a
heading, a citation or a link. Text in an inline code span SHALL NOT be a citation or a link.

#### Scenario: IDG-005.01 Heading in a fenced code block

- **WHEN** a spec has the line `### Requirement: Example` in a fenced code block
- **THEN** that line causes no `[requirement-id]` failure

#### Scenario: IDG-005.02 Citation in code

- **WHEN** a document has the text ``Write `[WID-099]` like this.``
- **AND** a fenced code block that holds the line `[WID-098]`
- **THEN** neither `WID-099` nor `WID-098` is a citation

### Requirement: IDG-006 Linear-time parsing

The time to find headings, identifiers, citations, links, code spans and code fences in a line
SHALL grow linearly with the length of the line. A spec or a document that is hostile or malformed
SHALL NOT cause catastrophic backtracking.

#### Scenario: IDG-006.01 Hostile line

- **WHEN** a spec has a line of 100,000 characters that repeats a fragment of a heading, a
  citation, a link or a code span
- **THEN** the parse of that line ends in less than one second
