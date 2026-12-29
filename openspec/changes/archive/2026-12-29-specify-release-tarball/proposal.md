# Proposal

## Why

Each `v*` tag now makes a GitHub release that has a package file with a build provenance
attestation (issue #10). The README tells users to install `spec-ids` from that file (issue #23).
The specs do not describe the file. PKG-001 says that the package has "no release tarball", which
is not true. A user cannot find in the specs what a release holds or how to check it.

## What Changes

1. Change PKG-001. Remove the statement that the package has no release tarball. The install from
   a git tag stays the same.
2. Add a requirement for the package file of a release: its name, its content and its version.
3. Add a requirement for the build provenance attestation of the package file.

The release workflow, the README and `DEVELOPING.md` already match these requirements. This change
edits no code.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `package-distribution`: PKG-001 loses the statement about the release tarball. The capability
  gets two new requirements: the package file of a release and its attestation.

## Impact

1. The archive of the change edits `openspec/specs/package-distribution/spec.md`.
2. The archive raises `next` of `PKG` in `openspec/spec-ids.yaml` from 5 to 7.
3. No source file, workflow or package changes.
