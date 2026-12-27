/**
 * Parses the ledger `openspec/spec-ids.yaml`.
 *
 * The ledger records the prefix of each capability, the next free requirement number of the
 * prefix, and each retired identifier. Unknown fields of an entry stay available in `fields`,
 * so a caller can apply its own rules, such as `implemented-by`, without a second parse.
 */
import YAML from "yaml";

import { canonical, LEDGER, PREFIX } from "./ids.ts";
import type { Files } from "./markdown.ts";

/** The largest `next` that the rules accept, so `[missing-id]` stays bounded. */
export const MAX_NEXT = 99999;

/** The parsed YAML mapping of a ledger entry. */
export type EntryFields = Record<string, unknown>;

/** A parsed ledger. */
export interface Ledger {
  /** Prefix -> capability, next free requirement number, and all fields of the entry. */
  prefixes: Map<string, { capability: string; next: number; fields: EntryFields }>;
  /** Canonical retired identifier -> replacement, reason, and all fields of the entry. */
  retired: Map<string, { replacedBy?: string; reason: string; fields: EntryFields }>;
}

/**
 * Tells whether a file map holds a ledger.
 *
 * A caller uses this instead of the failure text of `parseLedger`.
 */
export const ledgerExists = (files: Files): boolean => files[LEDGER] !== undefined;

/**
 * Reports whether `id` or its requirement is retired.
 *
 * A retired requirement retires each of its scenarios.
 */
export const isRetired = (ledger: Ledger | undefined, id: string): boolean =>
  !!ledger && (ledger.retired.has(id) || ledger.retired.has(id.split(".")[0]));

/**
 * Parses the ledger text into `failures`, or returns `undefined` when the text is absent or
 * is not valid YAML.
 *
 * A missing `prefixes` map or `retired` list is a failure, but the returned ledger still
 * holds the entries parsed before the failure. A `next` above `MAX_NEXT` is a failure, which
 * bounds the work of `[missing-id]`.
 */
export function parseLedger(text: string | undefined, failures: string[]): Ledger | undefined {
  if (text === undefined) {
    failures.push(`[ledger] ${LEDGER} does not exist.`);
    return undefined;
  }
  // biome-ignore lint/suspicious/noExplicitAny: YAML.parse returns untyped data, and each field is checked below.
  let data: any;
  try {
    data = YAML.parse(text);
  } catch (error) {
    failures.push(`[ledger] ${LEDGER} is not valid YAML: ${(error as Error).message}`);
    return undefined;
  }
  const ledger: Ledger = { prefixes: new Map(), retired: new Map() };
  const prefixes = data?.prefixes;
  // YAML.parse gives a mapping the Object prototype. A sequence, set, omap or pairs value
  // has another prototype and is not the prefixes map.
  if (typeof prefixes !== "object" || prefixes === null || Object.getPrototypeOf(prefixes) !== Object.prototype) {
    failures.push(`[ledger] ${LEDGER} has no prefixes map.`);
    return ledger;
  }
  // biome-ignore lint/suspicious/noExplicitAny: the entries of the parsed map are untyped, and each field is checked below.
  for (const [prefix, entry] of Object.entries<any>(prefixes)) {
    if (
      !PREFIX.test(prefix) ||
      typeof entry?.capability !== "string" ||
      !Number.isInteger(entry?.next) ||
      entry.next < 1 ||
      entry.next > MAX_NEXT
    ) {
      failures.push(
        `[ledger] ${LEDGER}: prefix entry "${prefix}" needs a capability and a positive integer next.`,
      );
      continue;
    }
    ledger.prefixes.set(prefix, {
      capability: entry.capability,
      next: entry.next,
      fields: entry as EntryFields,
    });
  }
  if (!Array.isArray(data.retired)) {
    failures.push(`[ledger] ${LEDGER} has no retired list.`);
    return ledger;
  }
  for (const entry of data.retired) {
    const key = typeof entry?.id === "string" ? canonical(entry.id) : undefined;
    const target = entry?.replaced_by;
    if (!key || typeof entry.reason !== "string" || !entry.reason.trim()) {
      failures.push(
        `[ledger] ${LEDGER}: retired entry ${JSON.stringify(entry)} needs a well-formed id and a reason.`,
      );
      continue;
    }
    if (target !== undefined && (typeof target !== "string" || !canonical(target))) {
      failures.push(`[ledger] ${LEDGER}: replaced_by of ${entry.id} is not a well-formed identifier.`);
      continue;
    }
    ledger.retired.set(key, {
      replacedBy: target === undefined ? undefined : canonical(target),
      reason: entry.reason,
      fields: entry as EntryFields,
    });
  }
  return ledger;
}
