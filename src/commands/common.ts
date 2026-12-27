/**
 * Shared steps of the command functions: ledger parsing and live headings.
 */
import { LEDGER } from "../ids.ts";
import { type Ledger, parseLedger } from "../ledger.ts";
import type { Files } from "../markdown.ts";
import { parseSpec, parseSpecs, type Heading } from "../spec.ts";
import type { CommandResult } from "./types.ts";

/** An open change spec: below `openspec/changes/`, but not below `archive/`. */
export const OPEN_CHANGE_SPEC = /^openspec\/changes\/(?!archive\/)[^/]+\/specs\/.+\/spec\.md$/;

/**
 * Parses the ledger for a command other than `check`.
 *
 * Returns the ledger, its text, and a failure result when the ledger is absent or has a
 * `[ledger]` failure. Such a command must not act on a broken ledger.
 */
export function commandLedger(
  files: Files,
): { ledger: Ledger; text: string; failure?: CommandResult } {
  const failures: string[] = [];
  const ledger = parseLedger(files[LEDGER], failures);
  if (!ledger || failures.length > 0) {
    return { ledger: ledger!, text: files[LEDGER] ?? "", failure: { stdout: [], stderr: failures, code: 1 } };
  }
  return { ledger, text: files[LEDGER] };
}

/** The live headings of the main specs, in path and line order. */
export const liveHeadings = (files: Files): Heading[] => parseSpecs(files);

/** The headings of the main specs and the open change specs, in path and line order. */
export function liveAndOpenChangeHeadings(files: Files): Heading[] {
  const headings = liveHeadings(files);
  for (const file of Object.keys(files).filter((file) => OPEN_CHANGE_SPEC.test(file)).sort()) {
    headings.push(...parseSpec(file, files[file]).headings);
  }
  return headings;
}
