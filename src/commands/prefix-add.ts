/**
 * The `prefix add` command: adds a prefix entry to the ledger.
 */
import { LEDGER } from "../ids.ts";
import { addPrefix } from "../ledger-edit.ts";
import { commandLedger } from "./common.ts";
import type { CommandInput, CommandResult } from "./types.ts";

/**
 * Adds `prefix` for `capability`.
 *
 * The command refuses a prefix that the ledger has and a capability that already has a
 * prefix. It returns the new ledger text and leaves the write to the caller.
 */
export function prefixAdd(
  { files }: CommandInput,
  prefix: string,
  capability: string,
): CommandResult {
  const { ledger, text, failure } = commandLedger(files);
  if (failure) return failure;
  if (ledger.prefixes.has(prefix)) {
    return {
      stdout: [],
      stderr: [`prefix ${prefix} is already in ${LEDGER}.`],
      code: 1,
    };
  }
  for (const [existing, entry] of ledger.prefixes) {
    if (entry.capability === capability) {
      return {
        stdout: [],
        stderr: [`capability ${capability} already has the prefix ${existing}.`],
        code: 1,
      };
    }
  }
  return {
    stdout: [`Added prefix ${prefix} for capability ${capability}.`],
    stderr: [],
    code: 0,
    ledger: addPrefix(text, prefix, capability),
  };
}
