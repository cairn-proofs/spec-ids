# Proposal

## Why

Two failures of `spec-ids new` do not tell the reader what to do next
([issue #15](https://github.com/cairn-proofs/spec-ids/issues/15)). In one run, an agent read
`requirement REL-007 is not in the specs.` as a limit of the tool. The agent then wrote scenario
identifiers by hand. The correct next step was to write the requirement heading in the delta spec
and run the command again. The failure for an unknown prefix has the same gap. The README section
on `new` also omits three facts. It does not say which specs the command reads. It does not say
that the command returns the same identifier until the heading is in a spec. It does not say how
to get several scenario identifiers for one requirement.

## What Changes

1. `spec-ids new <PREFIX-NNN>` for a requirement that no main spec and no open change spec has
   writes this line on standard error. The text `<change>` is literal. The exit status stays 1.

   `requirement <PREFIX-NNN> is not in the main specs or in an open change spec. Add its heading to a spec below openspec/changes/<change>/specs/ and run the command again.`
2. `spec-ids new <PREFIX>` for a prefix that the ledger does not have writes this line on standard
   error. The text `<name>` is literal. The exit status stays 1.

   `prefix <PREFIX> is not in openspec/spec-ids.yaml. Run spec-ids prefix add <PREFIX> --capability <name> first.`
3. The README item on `new` states three facts that [CMD-003] and [CMD-004] already state:
   1. The command reads the main specs and the open change specs, not the archived changes.
   2. The command writes no file, so it returns the same identifier until the heading is in a
      spec.
   3. To get several scenario identifiers for one requirement, write each heading and then run
      the command again.

Decision: the unknown-prefix failure of `spec-ids retire` ([CMD-006.05]) keeps its text. Source:
the issue asks for new text only for the two failures of `new`, and names only CMD-003.04 and
CMD-004.05 as the scenarios to change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

1. `identifier-commands`: the scenarios CMD-003.04 and CMD-004.05 state the new failure text. The
   requirement text of CMD-003 and CMD-004 does not change.

## Impact

1. Code: `src/commands/new.ts`, the two failure strings.
2. Tests: `test/commands.test.ts`, the tests `CMD-003.04 unknown prefix` and
   `CMD-004.05 unknown requirement`.
3. Documentation: `README.md`, item 3 of `## Commands`.
4. Public API: the text of two failure lines changes. A caller that matches the old text exactly
   must change. The exit status, the command-line options and the library exports do not change.
5. Ledger: no new identifier, so `openspec/spec-ids.yaml` does not change.
6. Dependencies: none.
