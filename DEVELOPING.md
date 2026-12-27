# Develop

## Requirements

1. Node.js 22.20 or later.
2. [mise](https://mise.jdx.dev) installs the tools that `mise.toml` pins: Node.js, OpenSpec, Semgrep and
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

1. `npm run lint` runs [Biome](https://biomejs.dev) on `src/`, `scripts/` and `test/`. A warning fails the run.
   `biome.json` lists the skipped files and the two style rules that are off. To accept a finding, add a `biome-ignore`
   comment that states the reason.
2. `npm run sast` runs Semgrep on `src/`, `scripts/` and `test/`. It applies the project rules of
   `.semgrep/rules.yml` and the Registry packs `p/typescript`, `p/nodejs` and `p/security-audit`. Any finding fails the
   run. Telemetry is off. The Registry packs need the network, and the project rules do not. `.semgrepignore` lists
   the paths that Semgrep skips. To accept a finding, add a `# nosemgrep: <rule-id>` comment (`// nosemgrep: <rule-id>`
   in TypeScript) to the line, and state the reason in a comment above it.
3. `npm run vuln` runs OSV-Scanner on `package-lock.json` and fails when a locked package has a known advisory. It
   needs the network.

`npm test` runs the tests from source with the Node.js test runner. The tests that need a
process run `node src/cli/main.ts` in temporary git repositories.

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
