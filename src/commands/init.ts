/**
 * The command function `init`: it gives a project without a ledger an empty one.
 */
import { LEDGER } from "../ids.ts";
import { ledgerExists } from "../ledger.ts";
import type { CommandInput, CommandResult } from "./types.ts";

/**
 * The ledger text of a new project: an empty prefix map and no retired identifiers.
 *
 * The ledger editor accepts this empty form, so `prefix add` and `retire` can edit it.
 */
const EMPTY_LEDGER = "prefixes: {}\nretired: []\n";

/**
 * Creates an empty ledger when the project has none.
 *
 * An existing ledger is a refusal, whatever its content: the command does not parse it.
 * On success the returned `ledger` holds the new text, and the caller writes it.
 */
export function init({ files }: CommandInput): CommandResult {
  if (ledgerExists(files)) {
    return { stdout: [], stderr: [`${LEDGER} already exists.`], code: 1 };
  }
  return {
    stdout: [`Created ${LEDGER}.`],
    stderr: [],
    code: 0,
    ledger: EMPTY_LEDGER,
  };
}
