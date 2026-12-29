# Tasks

## 1. Verify the release against the delta

- [x] 1.1 Download `cairn-proofs-spec-ids-0.2.2.tgz` from the release `v0.2.2`. Verify that the name
  is `cairn-proofs-spec-ids-0.2.2.tgz`, that `package/dist/index.js` is in the file, and that
  `package/package.json` has the name `@cairn-proofs/spec-ids` and the version `0.2.2`
  (PKG-005.01).
- [x] 1.2 Run `gh attestation verify cairn-proofs-spec-ids-0.2.2.tgz --repo cairn-proofs/spec-ids`
  on the file from 1.1. Verify that the exit status is 0 (PKG-006.01).

## 2. Verify the change

- [x] 2.1 Run `openspec validate specify-release-tarball --strict` and verify that it reports no
  error.
- [x] 2.2 Run `npx spec-ids check` and verify that it reports no failure.

## Workflow follow-up

- Archive the change. The archive raises `next` of `PKG` in `openspec/spec-ids.yaml` from 5 to 7.
