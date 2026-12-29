# Develop

## Requirements

1. Node.js 22.20 or later.
2. [mise](https://mise.jdx.dev) installs the tools that `mise.toml` pins: Node.js, OpenSpec, Opengrep and
   OSV-Scanner. Run `mise install` once. `mise.lock` and the files of `.mise/locks/` hold the checksums and the locked
   dependencies of these tools, so commit them. After a change to a version in `mise.toml`, run `mise lock` and commit
   the result.
3. [OpenSpec](https://github.com/Fission-AI/OpenSpec) 2.4.0 or later. The project links the
   `cairn-spec-driven` preset of
   [cairn-proofs/openspec](https://github.com/cairn-proofs/openspec), whose README lists what
   the preset needs.

## Setup

```sh
npm ci
```

## Checks

```sh
npm run build
npm run typecheck
npm test
npm run lint
npm run sast
npm run vuln
```

`npm run check` runs `typecheck`, `lint`, `test`, `sast` and `vuln` in that order, and stops at the first failure.
The workflow `.github/workflows/build.yml` runs it on each pull request, on each push to `main`, and by hand. The job is named `check`.

1. `npm run lint` runs [Biome](https://biomejs.dev) on `src/`, `scripts/` and `test/`. A warning fails the run.
   `biome.json` lists the skipped files and the two style rules that are off. To accept a finding, add a `biome-ignore`
   comment that states the reason.
2. `npm run sast` runs [Opengrep](https://github.com/opengrep/opengrep) on `src/`, `scripts/` and `test/` with the
   rules of `.semgrep/rules.yml`. The rules use the Semgrep rule syntax. The run needs no network and no third-party
   rules. Any finding fails the run. To accept a finding, add a `// nosemgrep: <rule-id>` comment to the line, and state
   the reason in a comment above it.
3. `npm run vuln` runs OSV-Scanner on `package-lock.json` and fails when a locked package has a known advisory. It
   needs the network.

`npm test` runs the tests from source with the Node.js test runner. The tests that need a
process run `node src/cli/main.ts` in temporary git repositories and
`node src/issue-link/main.ts` in temporary folders.

## Release

The workflow `.github/workflows/release.yml` runs on each `v*` tag. It checks that the tag is `v` and the `version` of
`package.json`, and that the tagged commit is on `main`. It runs `typecheck`, `lint`, `test` and `sast`, packs the
package with `npm pack`, signs the tarball with a build provenance attestation, and attaches it to the release of the
tag. When no release exists, it creates a draft. A maintainer reviews the draft and publishes it. The workflow does not
run `vuln`, so a new advisory cannot stop a release build. Run `npm run vuln` before you tag. It does not publish to the
npm registry.

To release:

1. Set `version` in `package.json` and merge the change to `main`.
2. Tag the merge commit `v<version>` and push the tag.
3. Check the draft release and publish it.

To check a downloaded tarball, run `gh attestation verify <file> --repo cairn-proofs/spec-ids`.

## Store parity

`scripts/compare-store.ts` compares the rule output of this tool with the checker of
`oscal-bindings-specs` at the commit that the store uses. It clones the checkout to a
temporary folder, runs `npm ci`, and runs both checkers on a clean tree and on one change for
each rule:

```sh
npm run build
node scripts/compare-store.ts /path/to/oscal-bindings-specs 6060c93
```

The script is a one-time check for a release and for each move of the store. It needs the
network for `npm ci`, so `npm test` does not run it.
