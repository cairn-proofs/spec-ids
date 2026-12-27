/**
 * The `sync` command: raises `next` of each prefix to one more than its highest live
 * requirement number after a merge.
 */
import { LEDGER, render } from "../ids.ts";
import { isRetired } from "../ledger.ts";
import { setNext } from "../ledger-edit.ts";
import { SPEC_PATH } from "../markdown.ts";
import { parseSpec, parseSpecs } from "../spec.ts";
import { commandLedger } from "./common.ts";
import type { CommandInput, CommandResult } from "./types.ts";

/**
 * Syncs the high-water marks of the ledger.
 *
 * The command refuses to write when a capability has no prefix, when a base identifier is
 * neither live nor retired, or when the base ref cannot be read. Unlike `[vanished-scenario]`
 * of `check`, the base check applies to a requirement below `next` too: a `next` from an
 * incomplete merge hides the gap.
 */
export function sync({ files, base }: CommandInput): CommandResult {
  const { ledger, text, failure } = commandLedger(files);
  if (failure) return failure;

  const stderr: string[] = [];
  const capabilities = new Set<string>();
  for (const file of Object.keys(files)) {
    const match = SPEC_PATH.exec(file);
    if (match) capabilities.add(match[1]);
  }
  for (const capability of [...capabilities].sort()) {
    if (![...ledger.prefixes.values()].some((entry) => entry.capability === capability)) {
      stderr.push(`[prefix] capability ${capability} has no prefix in ${LEDGER}.`);
    }
  }

  const headings = parseSpecs(files);
  const live = new Set<string>();
  for (const heading of headings) if (heading.id) live.add(heading.id);

  if (base instanceof Error) {
    stderr.push(`[vanished-scenario] cannot read the main specs at the base ref: ${base.message}`);
  } else {
    const before = new Set<string>();
    for (const [file, spec] of Object.entries(base ?? {})) {
      if (!SPEC_PATH.test(file)) continue;
      for (const heading of parseSpec(file, spec).headings) if (heading.id) before.add(heading.id);
    }
    for (const id of [...before].sort()) {
      if (!live.has(id) && !isRetired(ledger, id)) {
        stderr.push(
          `[vanished-scenario] ${render(id)} is in the base specs and is neither live nor retired.`,
        );
      }
    }
  }
  if (stderr.length > 0) return { stdout: [], stderr, code: 1 };

  const highest = new Map<string, number>();
  for (const heading of headings) {
    if (heading.kind !== "requirement" || !heading.id) continue;
    const number = Number(heading.id.split("-")[1]);
    highest.set(heading.prefix!, Math.max(highest.get(heading.prefix!) ?? 0, number));
  }

  const stdout: string[] = [];
  let edited = text;
  for (const [prefix, entry] of ledger.prefixes) {
    const high = highest.get(prefix);
    if (high === undefined || high < entry.next) continue;
    const next = high + 1;
    edited = setNext(edited, prefix, next);
    stdout.push(`${prefix}: next ${entry.next} -> ${next}`);
  }
  if (stdout.length === 0) return { stdout: ["next is up to date."], stderr: [], code: 0 };
  return { stdout, stderr: [], code: 0, ledger: edited };
}
