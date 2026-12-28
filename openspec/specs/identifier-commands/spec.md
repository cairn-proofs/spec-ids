# identifier-commands Specification

## Purpose

Defines the commands of the `spec-ids` tool that query or edit the ledger, and the behavior that
each command of the tool shares.

## Requirements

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

### Requirement: CMD-002 Usage errors

The tool SHALL reject an unknown command, an unknown option, a missing argument or option, and a
malformed prefix or identifier. A `--base` value that is empty or starts with `-` is malformed. A
`--reason` or `--capability` value with a line break is malformed. On
a usage error the tool SHALL write a message and the usage on standard error, exit with status 2
and write nothing. `spec-ids --help` SHALL write the usage and `spec-ids --version` SHALL write
the version, each with exit status 0.

#### Scenario: CMD-002.01 Unknown command

- **WHEN** the user runs `spec-ids list`
- **THEN** the tool exits with status 2

#### Scenario: CMD-002.02 Option value that starts with a dash

- **WHEN** the user runs `spec-ids check --base --output=x`
- **THEN** the tool exits with status 2 and runs no git command

#### Scenario: CMD-002.03 Version

- **WHEN** the user runs `spec-ids --version`
- **THEN** the tool writes the version of the package, for example `0.1.0`, and exits with status
  0

#### Scenario: CMD-002.04 Reason with a line break

- **WHEN** the user runs `spec-ids retire WID-002.03 --reason "a` + line break + `b"`
- **THEN** the tool exits with status 2 and leaves the ledger unchanged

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

### Requirement: CMD-005 Add a prefix

`spec-ids prefix add <PREFIX> --capability <name>` SHALL add the entry
`<PREFIX>: { capability: <name>, next: 1 }` after the last prefix entry of the ledger. The name is
one path segment: not empty, not `.` or `..`, and without `/`, `\` or white space. The command
fails when the ledger has the prefix or when the capability has a prefix.

#### Scenario: CMD-005.01 New prefix

- **WHEN** the ledger has no prefix `RWD` and no prefix for `widget-rules`
- **AND** the user runs `spec-ids prefix add RWD --capability widget-rules`
- **THEN** the ledger maps `RWD` to `{ capability: widget-rules, next: 1 }`
- **AND** the command writes `Added prefix RWD for capability widget-rules.`

#### Scenario: CMD-005.02 Existing prefix

- **WHEN** the ledger has the prefix `WID`
- **THEN** `spec-ids prefix add WID --capability other` writes
  `prefix WID is already in openspec/spec-ids.yaml.` and exits with status 1

#### Scenario: CMD-005.03 Capability with a prefix

- **WHEN** the ledger maps `WID` to `widget-parsing`
- **THEN** `spec-ids prefix add WDG --capability widget-parsing` writes
  `capability widget-parsing already has the prefix WID.` and exits with status 1

### Requirement: CMD-006 Retire an identifier

`spec-ids retire <ID> --reason <text> [--replaced-by <ID>]` SHALL add a retired entry with the
`id`, the `reason` and, when given, the `replaced_by`, in the published form of [IDG-004]. The
command fails in these conditions:

1. The ledger has no prefix of the identifier.
2. A main spec has the identifier.
3. The ledger retires the identifier or its requirement.
4. The reason is empty after the removal of white space.
5. The `replaced_by` identifier is not live.

#### Scenario: CMD-006.01 Retire a removed scenario

- **WHEN** the main specs have no `WID-002.03` and the ledger does not retire it
- **AND** the user runs `spec-ids retire WID-002.03 --reason "Merged into WID-002.02"`
- **THEN** the ledger holds a retired entry with `id: WID-002.03`
- **AND** the command writes `Retired WID-002.03.`

#### Scenario: CMD-006.02 Live identifier

- **WHEN** `openspec/specs/widget-parsing/spec.md` has the heading `WID-001`
- **THEN** `spec-ids retire WID-001 --reason x` writes
  `WID-001 is live in openspec/specs/widget-parsing/spec.md.` and exits with status 1

#### Scenario: CMD-006.03 Retired identifier

- **WHEN** the ledger retires `WID-004`
- **THEN** `spec-ids retire WID-004.01 --reason x` writes `WID-004.01 is already retired.` and
  exits with status 1

#### Scenario: CMD-006.04 Replacement that is not live

- **WHEN** no main spec has `RWD-099`
- **THEN** `spec-ids retire WID-004 --reason moved --replaced-by RWD-099` writes
  `replaced_by RWD-099 is not live.` and exits with status 1

#### Scenario: CMD-006.05 Unknown prefix

- **WHEN** the ledger has no prefix `XYZ`
- **THEN** `spec-ids retire XYZ-001 --reason x` writes
  `prefix XYZ is not in openspec/spec-ids.yaml.` and exits with status 1

### Requirement: CMD-007 Show an identifier

`spec-ids show <ID>` SHALL write the state of the identifier: `live`, `retired` or `unknown`. For
a live identifier it SHALL write the file, the line and the text of each heading with it. For a
retired identifier it SHALL write the retired entry, or the entry of its retired requirement, with
the `reason` and the `replaced_by`. The command exits with status 0 for each state.

#### Scenario: CMD-007.01 Live identifier

- **WHEN** line 12 of `openspec/specs/widget-parsing/spec.md` is
  `### Requirement: WID-002 Widget key form`
- **THEN** `spec-ids show WID-002` writes `WID-002 live` and
  `openspec/specs/widget-parsing/spec.md:12 WID-002 Widget key form`

#### Scenario: CMD-007.02 Retired identifier

- **WHEN** the ledger retires `WID-004` with the reason `moved` and `replaced_by: RWD-002`
- **THEN** `spec-ids show WID-004` writes `WID-004 retired`, `reason: moved` and
  `replaced_by: RWD-002`

#### Scenario: CMD-007.03 Scenario of a retired requirement

- **WHEN** the ledger retires `WID-004` and has no entry for `WID-004.01`
- **THEN** `spec-ids show WID-004.01` writes `WID-004.01 retired with WID-004` and the reason of
  `WID-004`

#### Scenario: CMD-007.04 Unknown identifier

- **WHEN** no main spec has `WID-099` and the ledger does not retire it
- **THEN** `spec-ids show WID-099` writes `WID-099 unknown` and exits with status 0

### Requirement: CMD-008 Sync next after a merge

`spec-ids sync [--base <ref>]` SHALL set `next` of each prefix to one more than its highest live
requirement number, when that value is above `next`. It SHALL write one line
`<PREFIX>: next <old> -> <new>` for each change, or `next is up to date.` when nothing changes. It
SHALL NOT add a prefix or a retired entry. The base ref is `HEAD` when `--base` is absent.

#### Scenario: CMD-008.01 Merge added requirements

- **WHEN** `next` of `PRS` is `29` and the main specs have `PRS-029` and `PRS-030`
- **THEN** `spec-ids sync` sets `next` of `PRS` to `31` and writes `PRS: next 29 -> 31`

#### Scenario: CMD-008.02 Nothing to change

- **WHEN** each live requirement number is below `next` of its prefix
- **THEN** `spec-ids sync` writes `next is up to date.` and leaves the ledger unchanged

### Requirement: CMD-009 Sync refuses an incomplete ledger

`spec-ids sync` SHALL fail, and leave the ledger unchanged, when one of these conditions occurs:

1. A capability with a main spec has no prefix. The failure is the second `[prefix]` failure of
   [CHK-005].
2. An identifier at the base ref is not live and not retired. The failure has the text of the
   `[vanished-scenario]` failure of [CHK-008]. It applies also to a requirement below `next`.
3. The main specs at the base ref cannot be read.

#### Scenario: CMD-009.01 Capability without a prefix

- **WHEN** the main spec of `widget-rules` exists and the ledger has no prefix for it
- **THEN** `spec-ids sync` writes
  `[prefix] capability widget-rules has no prefix in openspec/spec-ids.yaml.`, exits with status 1
  and leaves the ledger unchanged

#### Scenario: CMD-009.02 Removed requirement without a retired entry

- **WHEN** the base specs have `WID-004`, the working tree does not, and the ledger does not
  retire it
- **THEN** `spec-ids sync` writes a `[vanished-scenario]` failure that contains `WID-004`, exits
  with status 1 and leaves the ledger unchanged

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
