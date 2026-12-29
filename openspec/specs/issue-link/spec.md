# issue-link Specification

## Purpose

Defines the `openspec-issue-link` command, which keeps a link between a GitHub issue and the name
of its OpenSpec change in two records that agree.

## Requirements

### Requirement: LNK-001 Link records

The command SHALL keep two records of a link:

1. The field record: the value of one GitHub issue field on the issue. The value is the change
   name.
2. The file record: the key `x-github-issue` in `openspec/changes/<change>/.openspec.yaml`. The
   value is the issue as `owner/repo#number`, in double quotes.

A write of the file record SHALL keep the other keys and the comments of the file. A file that
already holds the value SHALL stay unchanged.

#### Scenario: LNK-001.01 File record

- **WHEN** `.openspec.yaml` of the change `add-x` holds `schema: spec-driven`
- **AND** the command writes the file record `cairn-proofs/x#12`
- **THEN** the file holds `schema: spec-driven` and `x-github-issue: "cairn-proofs/x#12"`

### Requirement: LNK-002 Issue argument

An issue argument SHALL be one of these forms:

1. A number, for example `12`.
2. `owner/repo#number`.
3. An issue URL `https://github.com/owner/repo/issues/number`.

A number SHALL belong to the repository of `--repo`, or else to the GitHub repository of the
`origin` remote. The command SHALL fail before a GitHub call when the argument has another form,
or when it names a repository that differs from `--repo`.

#### Scenario: LNK-002.01 Three forms

- **WHEN** the field record of `cairn-proofs/x#12` is `add-x`
- **AND** the user runs `get` with `12 --repo cairn-proofs/x`, with `cairn-proofs/x#12` and with
  `https://github.com/cairn-proofs/x/issues/12`
- **THEN** each run writes `add-x` and exits with status 0

#### Scenario: LNK-002.02 Repository conflict

- **WHEN** the user runs `openspec-issue-link get other-org/y#7 --repo cairn-proofs/x`
- **THEN** the command makes no GitHub call and exits with status 2

### Requirement: LNK-003 Command forms

The command SHALL accept these forms, with the options `--repo owner/name`, `--root <dir>` and
`--field-id <n>`:

1. `set <issue> <change> [--no-file]`
2. `get <issue>`
3. `issue <change>`
4. `sync --issue <issue>` or `sync --change <change>`, with exactly one of the two options.

For a command line with a missing or an extra argument, the command SHALL write the usage on
standard error and exit with status 2. `--root` names the project folder. The default is the
current folder.

#### Scenario: LNK-003.01 Missing argument

- **WHEN** the user runs `openspec-issue-link set 12`
- **THEN** the command writes the usage on standard error and exits with status 2

### Requirement: LNK-004 Issue field ID

The issue field of the field record SHALL be the value of `--field-id`. Without the option, it
SHALL be the value of the top-level key `x-github-issue-field` in the nearest
`openspec/config.yaml` in the project folder or a folder above it. The value SHALL be a positive
integer. A command that calls GitHub SHALL fail before a GitHub call when no value exists. Its
message SHALL name the key, the file and the option. An invalid value SHALL fail the same way,
with a message that names its source.

#### Scenario: LNK-004.01 Field ID from the project

- **WHEN** `openspec/config.yaml` holds `x-github-issue-field: 51495396`
- **AND** the issue field `51495396` of `cairn-proofs/x#12` is `add-x`
- **AND** the user runs `openspec-issue-link get 12 --repo cairn-proofs/x`
- **THEN** the command writes `add-x` and exits with status 0

#### Scenario: LNK-004.02 Option wins

- **WHEN** `openspec/config.yaml` holds `x-github-issue-field: 7`
- **AND** the user runs `openspec-issue-link get 12 --repo cairn-proofs/x --field-id 51495396`
- **THEN** the command reads the issue field `51495396`

#### Scenario: LNK-004.03 No field ID

- **WHEN** `openspec/config.yaml` has no `x-github-issue-field` key
- **AND** the user runs `openspec-issue-link get 12 --repo cairn-proofs/x`
- **THEN** the command makes no GitHub call
- **AND** writes a message that names `x-github-issue-field`, `openspec/config.yaml` and
  `--field-id`
- **AND** exits with status 2

### Requirement: LNK-005 Set a link

`set` SHALL write the field record and then the file record. A change name SHALL be lowercase
letters, digits and single hyphens. Before a GitHub call, `set` SHALL fail when the change name is
malformed or the change is not an active change of the project. With `--no-file`, `set` SHALL
write only the field record and SHALL not read the changes of the project.

#### Scenario: LNK-005.01 Set both records

- **WHEN** `add-x` is an active change
- **AND** the user runs `openspec-issue-link set 12 add-x --repo cairn-proofs/x`
- **THEN** the field record of `cairn-proofs/x#12` is `add-x`
- **AND** the file record of `add-x` is `cairn-proofs/x#12`

#### Scenario: LNK-005.02 Change that is not active

- **WHEN** `other` is not an active change
- **AND** the user runs `openspec-issue-link set 12 other --repo cairn-proofs/x`
- **THEN** the command makes no GitHub call and exits with status 2

### Requirement: LNK-006 Read a link

`get <issue>` SHALL write the field record of the issue on standard output. `issue <change>` SHALL
write the file record of the change on standard output, and SHALL make no GitHub call. When the
record does not exist, each SHALL write a message on standard error and exit with status 1.

#### Scenario: LNK-006.01 Field without a value

- **WHEN** the field record of `cairn-proofs/x#12` does not exist
- **AND** the user runs `openspec-issue-link get 12 --repo cairn-proofs/x`
- **THEN** the command exits with status 1

#### Scenario: LNK-006.02 Local read

- **WHEN** the file record of `add-x` is `cairn-proofs/x#12`
- **AND** the user runs `openspec-issue-link issue add-x`
- **THEN** the command writes `cairn-proofs/x#12`, makes no GitHub call and exits with status 0

### Requirement: LNK-007 Sync a link

`sync --issue <issue>` SHALL write the file record from the field record. `sync --change
<change>` SHALL write the field record from the file record. `sync` SHALL write only a record that
does not exist. It SHALL fail when the source record does not exist, or when the two records name
a different issue or change. It SHALL write which record it wrote, or that the two records agree.

#### Scenario: LNK-007.01 Fill the file record

- **WHEN** the field record of `cairn-proofs/x#12` is `add-x`
- **AND** `add-x` has no file record
- **AND** the user runs `openspec-issue-link sync --issue cairn-proofs/x#12`
- **THEN** the file record of `add-x` is `cairn-proofs/x#12`

#### Scenario: LNK-007.02 Conflict

- **WHEN** the file record of `add-x` is `cairn-proofs/x#12`
- **AND** the field record of `cairn-proofs/x#12` is `add-y`
- **AND** the user runs `openspec-issue-link sync --change add-x`
- **THEN** the command changes no record and exits with status 2

### Requirement: LNK-008 GitHub token

The command SHALL send its GitHub calls only to `https://api.github.com`, with the first token of
this list that is not empty:

1. The environment variable `GH_TOKEN`.
2. The environment variable `GITHUB_TOKEN`.
3. The output of `gh auth token`.

When no token exists, a command that calls GitHub SHALL fail with a message that names the three
sources.

#### Scenario: LNK-008.01 Environment wins

- **WHEN** `GH_TOKEN` is `a` and `gh auth token` writes `b`
- **THEN** the command sends its GitHub calls with the token `a`

### Requirement: LNK-009 Failures

A failure other than a usage error of [LNK-003] or a missing record of [LNK-006] SHALL write a
line that starts with `error: ` on standard error. The exit status SHALL be 2 for a failure that
the user can correct:

1. A malformed argument, or a change that is not active.
2. A missing source record of `sync`, or a conflict.
3. A missing or invalid field ID, or a missing token.
4. A failed GitHub call, with its HTTP status in the message when GitHub sent one.

The next requirement states the other failures.

#### Scenario: LNK-009.01 GitHub refusal

- **WHEN** GitHub answers a call of `set` with the HTTP status 403
- **THEN** the command writes a line that starts with `error:` and has `403`
- **AND** exits with status 2

### Requirement: LNK-010 Local failures and unknown options

A failure of the local project SHALL give the exit status 2: `openspec` not on the `PATH` or
failing, a missing or invalid `.openspec.yaml`, a file record that is not `owner/repo#number`, or
no `origin` remote that names a GitHub repository. An unknown option, and an option without a
value, SHALL give the exit status 70, as in the cairn-commons version.

#### Scenario: LNK-010.01 Unknown option

- **WHEN** the user runs `openspec-issue-link get 12 --bogus --field-id 1`
- **THEN** the command writes a line that starts with `error:` and exits with status 70

#### Scenario: LNK-010.02 Invalid change file

- **WHEN** `.openspec.yaml` of the active change `add-x` is not valid YAML
- **AND** the user runs `openspec-issue-link issue add-x`
- **THEN** the command writes a line that starts with `error:` and exits with status 2
