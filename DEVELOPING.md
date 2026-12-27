# Develop

## Requirements

1. Node.js 22.20 or later.
2. [OpenSpec](https://github.com/Fission-AI/OpenSpec) 2.4.0 or later. The project links the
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
```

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
