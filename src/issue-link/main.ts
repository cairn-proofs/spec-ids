#!/usr/bin/env node
// Copyright 2026 Always August, LLC.

// Process entry for the openspec-issue-link command. run() owns all command
// behavior; this module only maps its result and failures to the process.

import process from "node:process";
import { LinkError } from "./issue-field.ts";
import { run } from "./run.ts";

try {
  process.exitCode = await run(process.argv.slice(2));
} catch (error) {
  process.stderr.write(`error: ${error instanceof Error ? error.message : String(error)}\n`);
  // Expected command failures are correctable by the user. Any other failure
  // keeps the exit status that the original command used for internal errors.
  process.exitCode = error instanceof LinkError ? 2 : 70;
}
