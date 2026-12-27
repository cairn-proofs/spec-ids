/**
 * The command-line `check` command: reads the project and the base ref, then runs the
 * library `check` on them.
 */
import { check } from "../../commands/check.ts";
import { run as runCommand } from "../run.ts";

/** Runs `spec-ids check [--base <ref>]`. */
export function run(values: Record<string, string | undefined>): Promise<number> {
  return Promise.resolve(
    runCommand({ invoke: (input) => check(input), needsBase: true, baseRef: values.base ?? "HEAD" }),
  );
}
