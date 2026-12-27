/**
 * The `check` command: runs every identifier rule and reports the failures.
 */
import { checkSpecIds } from "../rules.ts";
import type { CommandInput, CommandResult } from "./types.ts";

/**
 * Runs the rules on the working tree and the base ref.
 *
 * The base is empty when the caller gives none. The count line goes to standard output
 * even when failures occur, so a script can read the number of failures.
 */
export function check({ files, base }: CommandInput): CommandResult {
  const failures = checkSpecIds(files, base ?? {});
  return {
    stdout: [failures.length ? `${failures.length} spec identifier failure(s)` : "spec identifiers: ok"],
    stderr: failures,
    code: failures.length ? 1 : 0,
  };
}
