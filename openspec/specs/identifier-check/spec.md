# identifier-check Specification

## Purpose

Defines the identifier rules that read only the ledger and the specs of a project, and the
`spec-ids check` command that runs them.

## Requirements

### Requirement: CHK-001 Scope of the check

The check SHALL read the identifier headings of the main specs only, which are the files
`openspec/specs/<capability>/spec.md`. The citation and link rules SHALL read each Markdown file
below `openspec/specs/` and `docs/`. A heading is live when a main spec has it. The heading and
ledger failures of [IDG-001], [IDG-002], [IDG-003] and [LDG-001] to [LDG-003] are failures of the
check.

#### Scenario: CHK-001.01 Clean project

- **WHEN** the main specs and the ledger obey each rule
- **THEN** the check reports no failure

#### Scenario: CHK-001.02 Change specs are out of scope

- **WHEN** the file `openspec/changes/x/specs/y/spec.md` has the heading
  `### Requirement: No id`
- **THEN** the check reports no failure

### Requirement: CHK-002 Check command

`spec-ids check [--base <ref>]` SHALL run the rules on the project in the current directory. It
SHALL write each failure as one line on standard error. Then it SHALL write
`<count> spec identifier failure(s)` or `spec identifiers: ok` on standard output. The exit status
SHALL be 1 when a failure occurs, else 0. The base ref is `HEAD` when `--base` is absent.

#### Scenario: CHK-002.01 Failure

- **WHEN** the main specs have one heading without an identifier
- **THEN** `spec-ids check` writes the `[requirement-id]` failure on standard error
- **AND** writes `1 spec identifier failure(s)` on standard output
- **AND** exits with status 1

#### Scenario: CHK-002.02 Pass

- **WHEN** the project obeys each rule
- **THEN** `spec-ids check` writes `spec identifiers: ok` and exits with status 0

### Requirement: CHK-003 Failure order

The check SHALL report the failures in this order:

1. The heading failures, file by file in path order.
2. `[duplicate-id]`.
3. The `[ledger]` failures.
4. `[prefix]`, then `[next]`, then `[missing-id]`, then `[vanished-scenario]`.
5. `[retired-reuse]` and `[replaced-by]`, retired entry by retired entry.
6. `[citation]` and `[link]`, line by line.
7. `[forward-citation]`.

#### Scenario: CHK-003.01 Two rules fail

- **WHEN** a heading has no identifier and the ledger is missing
- **THEN** the `[requirement-id]` failure comes before the `[ledger]` failure

### Requirement: CHK-004 Unique identifiers

No identifier SHALL be on two headings. Else the failure is
`[duplicate-id] <id> is on <count> headings: <file> "<text>", <file> "<text>".`

#### Scenario: CHK-004.01 Duplicate requirement identifier

- **WHEN** two requirement headings have the identifier `WID-004`
- **THEN** a `[duplicate-id]` failure contains `WID-004 is on 2 headings`

### Requirement: CHK-005 One prefix for each capability

Each capability with a main spec SHALL have exactly one prefix in the ledger, and each identified
heading of the spec SHALL use that prefix. The failures are:

1. `[prefix] capability <capability> has <count> prefixes: <prefix>, <prefix>.`
2. `[prefix] capability <capability> has no prefix in openspec/spec-ids.yaml.`
3. `[prefix] <file>: heading "<text>" uses <prefix>, not the prefix <prefix> of <capability>.`

#### Scenario: CHK-005.01 Wrong prefix

- **WHEN** the spec of `widget-parsing`, whose prefix is `WID`, has the heading
  `### Requirement: OUT-012 One widget key`
- **THEN** a `[prefix]` failure contains `"OUT-012 One widget key" uses OUT`

#### Scenario: CHK-005.02 Capability without a prefix

- **WHEN** the main spec of `new-capability` exists and the ledger has no prefix for it
- **THEN** a `[prefix]` failure contains `capability new-capability has no prefix`

#### Scenario: CHK-005.03 Capability with two prefixes

- **WHEN** the ledger maps `WID` and `WDG` to the capability `widget-parsing`
- **THEN** a `[prefix]` failure contains `capability widget-parsing has 2 prefixes: WID, WDG`

### Requirement: CHK-006 Numbers below next

No requirement number SHALL be at or above `next` of its prefix. Else the failure is
`[next] <file>: heading "<text>" is at or above next (<next>) for <prefix>.`

#### Scenario: CHK-006.01 Number at the high-water mark

- **WHEN** `next` of `WID` is `7` and a heading is `### Requirement: WID-007 Too far`
- **THEN** a `[next]` failure contains `"WID-007 Too far"`

### Requirement: CHK-007 No missing number

Each requirement number below `next` of a prefix SHALL be live or retired. Else the failure is
`[missing-id] <id> is neither live nor retired.`

#### Scenario: CHK-007.01 Requirement removed without a ledger entry

- **WHEN** `next` of `WID` is `7` and no heading or retired entry has `WID-004`
- **THEN** a `[missing-id]` failure contains `WID-004 is neither live nor retired`

### Requirement: CHK-008 No vanished identifier

Each identifier in the main specs at the base ref SHALL be live or retired. Else the failure is
`[vanished-scenario] <id> is in the base specs and is neither live nor retired.` A requirement
whose number is below `next` of its prefix SHALL NOT get this failure, because [CHK-007] covers
it. When the main specs at the base ref cannot be
read, the failure is
`[vanished-scenario] cannot read the main specs at the base ref: <ref>: <reason>`.

#### Scenario: CHK-008.01 Scenario removed without a ledger entry

- **WHEN** the base specs have the scenario `WID-002.03` and the working tree does not
- **AND** the ledger does not retire `WID-002.03` or `WID-002`
- **THEN** a `[vanished-scenario]` failure contains `WID-002.03 is in the base specs`

#### Scenario: CHK-008.02 Requirement removed with its prefix

- **WHEN** the base specs have the requirement `RWD-001`
- **AND** the working tree has no heading `RWD-001` and the ledger has no prefix `RWD`
- **THEN** a `[vanished-scenario]` failure contains `RWD-001 is in the base specs`

#### Scenario: CHK-008.03 Requirement removed below next

- **WHEN** the base specs have the requirement `WID-004` and the working tree does not
- **AND** `next` of `WID` is `7` and the ledger does not retire `WID-004`
- **THEN** the check reports the `[missing-id]` failure for `WID-004`
- **AND** no `[vanished-scenario]` failure for `WID-004`

#### Scenario: CHK-008.04 Repository without a commit

- **WHEN** the project is a git repository with no commit and `--base` is absent
- **THEN** the base specs are empty and no `[vanished-scenario]` failure occurs

#### Scenario: CHK-008.05 Unknown base ref

- **WHEN** `--base` names a ref that does not exist
- **THEN** a failure starts with `[vanished-scenario] cannot read the main specs at the base ref: `

### Requirement: CHK-009 Retired identifiers stay retired

No heading SHALL use a retired identifier. Else the failure is
`[retired-reuse] <file>: heading "<text>" uses the retired identifier <id>.`

#### Scenario: CHK-009.01 Retired identifier on a heading

- **WHEN** the ledger retires `WID-004` and a heading has the identifier `WID-004`
- **THEN** a `[retired-reuse]` failure contains `retired identifier WID-004`

### Requirement: CHK-010 Replacement is live

The `replaced_by` identifier of a retired entry SHALL be live. Else the failure is
`[replaced-by] retired <id> has replaced_by <id>, which is not live.`

#### Scenario: CHK-010.01 Relocated requirement

- **WHEN** the ledger retires `WID-004` with `replaced_by: RWD-002` and `RWD-002` is live
- **THEN** the check reports no failure

#### Scenario: CHK-010.02 Relocation to a missing identifier

- **WHEN** the ledger retires `WID-004` with `replaced_by: RWD-099` and `RWD-099` is not live
- **THEN** a `[replaced-by]` failure contains `replaced_by RWD-099`

### Requirement: CHK-011 Citations resolve

A citation is the text `[PREFIX-NNN]` or `[PREFIX-NNN.MM]` where the ledger has `PREFIX`. Each
citation SHALL be live or retired. Else the failure is
`[citation] <file>:<line>: citation [<cited>] is neither live nor retired.` Bracketed text with a
prefix that the ledger does not have is not a citation.

#### Scenario: CHK-011.01 Citation of a live requirement

- **WHEN** a spec cites `[WID-002]` and `WID-002` is live
- **THEN** the citation causes no failure

#### Scenario: CHK-011.02 Citation of an unknown identifier

- **WHEN** line 1 of `docs/other.md` cites `[WID-099]`
- **THEN** a `[citation]` failure contains `docs/other.md:1: citation [WID-099]`

#### Scenario: CHK-011.03 Control identifier in brackets

- **WHEN** a document has the text `[CM-8](#cm-8-system-component-inventory) and [AC-2]`
- **AND** the ledger has neither the prefix `CM` nor `AC`
- **THEN** the text causes no failure

### Requirement: CHK-012 No forward citation

A requirement, with its scenarios, SHALL cite only requirements above it in its spec file. A
citation of its own scenarios or of another spec is allowed. Else the failure is
`[forward-citation] <file>:<line>: <requirement> cites <cited>, which is below it.`

#### Scenario: CHK-012.01 Backward citation

- **WHEN** the requirement `WID-003` cites `[WID-001]`, which is above it
- **THEN** the citation causes no failure

#### Scenario: CHK-012.02 Forward citation in the text

- **WHEN** the requirement `WID-001` cites `[WID-004]`, which is below it
- **THEN** a `[forward-citation]` failure contains `WID-001 cites WID-004, which is below it`

#### Scenario: CHK-012.03 Forward citation in a scenario

- **WHEN** a scenario of `WID-001` cites `[WID-004]`
- **THEN** a `[forward-citation]` failure contains `WID-001 cites WID-004, which is below it`

#### Scenario: CHK-012.04 Forward citation of a scenario

- **WHEN** the requirement `WID-001` cites `[WID-004.01]`
- **THEN** a `[forward-citation]` failure contains `WID-001 cites WID-004.01, which is below it`

#### Scenario: CHK-012.05 Own scenario

- **WHEN** the requirement `WID-002` cites `[WID-002.01]`
- **THEN** the citation causes no failure

#### Scenario: CHK-012.06 Another spec

- **WHEN** the spec of `widget-output` cites `[WID-006]`
- **THEN** the citation causes no failure

#### Scenario: CHK-012.07 Higher number above

- **WHEN** the requirement `WID-002` is above `WID-001` and `WID-001` cites `[WID-002]`
- **THEN** the citation causes no failure

### Requirement: CHK-013 Links to spec headings resolve

A link is a Markdown link `](<target>)` or `](<target> "<title>")`, where `<target>` has no white
space and none of the characters `(`, `)` and `]`. This rule applies to a `<target>` that is a
relative path with an anchor, where the path resolves to a main spec. That spec SHALL have a
heading with that anchor, as github-slugger makes it. Else the failure is
`[link] <file>:<line>: link <target> names no heading in <spec>.`

#### Scenario: CHK-013.01 Link to a live heading

- **WHEN** `docs/guide.md` links to
  `../openspec/specs/widget-parsing/spec.md#requirement-wid-002-widget-key-form`
- **AND** that spec has the heading `### Requirement: WID-002 Widget key form`
- **THEN** the link causes no failure

#### Scenario: CHK-013.02 Link to a missing heading

- **WHEN** a document links to
  `../openspec/specs/widget-parsing/spec.md#requirement-wid-099-gone`
- **AND** that spec has no such heading
- **THEN** a `[link]` failure contains `#requirement-wid-099-gone`

#### Scenario: CHK-013.03 Link to a bracketed heading

- **WHEN** a document links to
  `../openspec/specs/encryption/spec.md#requirement-encrypt-001-tls-12-for-all-data-in-transit`
- **AND** that spec has the heading
  `### Requirement: [ENCRYPT-001] TLS 1.2+ for all data in transit`
- **THEN** the link causes no failure
