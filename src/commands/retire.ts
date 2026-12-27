/**
 * The `retire` command: adds a retired entry to the ledger.
 */
import { canonical, LEDGER, render } from "../ids.ts";
import { isRetired } from "../ledger.ts";
import { addRetired } from "../ledger-edit.ts";
import { commandLedger, liveHeadings } from "./common.ts";
import type { CommandInput, CommandResult } from "./types.ts";

/**
 * Retires `id` with `reason` and an optional `replacedBy`.
 *
 * The five conditions fail in the order of CMD-006. The identifier can be in any form
 * that `canonical` accepts, and the ledger gets the published form.
 */
export function retire(
  { files }: CommandInput,
  id: string,
  reason: string,
  replacedBy?: string,
): CommandResult {
  const { ledger, text, failure } = commandLedger(files);
  if (failure) return failure;
  const key = canonical(id)!;
  const prefix = key.split("-")[0];
  if (!ledger.prefixes.has(prefix)) {
    return { stdout: [], stderr: [`prefix ${prefix} is not in ${LEDGER}.`], code: 1 };
  }
  const live = liveHeadings(files);
  const liveHeading = live.find((heading) => heading.id === key);
  if (liveHeading) {
    return {
      stdout: [],
      stderr: [`${render(key)} is live in ${liveHeading.file}.`],
      code: 1,
    };
  }
  if (isRetired(ledger, key)) {
    return { stdout: [], stderr: [`${render(key)} is already retired.`], code: 1 };
  }
  if (!reason.trim()) {
    return { stdout: [], stderr: ["reason is empty."], code: 1 };
  }
  const replacement = replacedBy === undefined ? undefined : canonical(replacedBy)!;
  if (replacement !== undefined && !live.some((heading) => heading.id === replacement)) {
    return {
      stdout: [],
      stderr: [`replaced_by ${render(replacement)} is not live.`],
      code: 1,
    };
  }
  return {
    stdout: [`Retired ${render(key)}.`],
    stderr: [],
    code: 0,
    ledger: addRetired(text, { id: render(key), reason, replacedBy: replacement && render(replacement) }),
  };
}
