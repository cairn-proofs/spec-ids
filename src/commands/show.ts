/**
 * The `show` command: writes the state of an identifier and its headings or retired entry.
 */
import { canonical, render } from "../ids.ts";
import { commandLedger, liveHeadings } from "./common.ts";
import type { CommandInput, CommandResult } from "./types.ts";

/**
 * Shows `id` as `live`, `retired`, or `unknown`.
 *
 * A live identifier lists each heading with its file, line and text. A retired identifier
 * shows its entry, or the entry of its retired requirement. An identifier that is both
 * live and retired shows both blocks, live first. Every state exits 0.
 */
export function show({ files }: CommandInput, id: string): CommandResult {
  const { ledger, failure } = commandLedger(files);
  if (failure) return failure;
  const key = canonical(id)!;
  const stdout: string[] = [];
  const live = liveHeadings(files).filter((heading) => heading.id === key);
  if (live.length > 0) {
    stdout.push(`${render(key)} live`);
    for (const heading of live) stdout.push(`${heading.file}:${heading.line} ${heading.text}`);
  }
  const retired = ledger.retired.get(key);
  const requirement = key.split(".")[0];
  const parent = key.includes(".") ? ledger.retired.get(requirement) : undefined;
  if (retired || parent) {
    const entry = retired ?? parent!;
    stdout.push(retired ? `${render(key)} retired` : `${render(key)} retired with ${render(requirement)}`);
    stdout.push(`reason: ${entry.reason}`);
    if (entry.replacedBy !== undefined) stdout.push(`replaced_by: ${render(entry.replacedBy)}`);
  }
  if (stdout.length === 0) stdout.push(`${render(key)} unknown`);
  return { stdout, stderr: [], code: 0 };
}
