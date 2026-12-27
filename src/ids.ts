/**
 * Parses the requirement and scenario identifiers of OpenSpec specs.
 */

/** The repository-relative path of the ledger. */
export const LEDGER = "openspec/spec-ids.yaml";

/** A requirement identifier at the start of heading text, in bare or bracketed form. */
export const REQUIREMENT_ID = /^(?:\[([A-Z]{2,})-(\d+)\]|([A-Z]{2,})-(\d+)) \S/;

/** A scenario identifier at the start of heading text, in bare or bracketed form. */
export const SCENARIO_ID = /^(?:\[([A-Z]{2,})-(\d+)\.(\d+)\]|([A-Z]{2,})-(\d+)\.(\d+)) \S/;

/** A bare identifier, as a ledger entry or a command argument takes it. */
export const ID = /^([A-Z]{2,})-(\d+)(?:\.(\d+))?$/;

/** A bracketed identifier in prose, such as `[WID-002]` or `[WID-002.01]`. */
export const CITATION = /\[([A-Z]{2,}-\d+(?:\.\d+)?)\]/g;

/** A prefix, as a ledger key or a command argument takes it. */
export const PREFIX = /^[A-Z]{2,}$/;

/**
 * Returns the canonical key of an identifier, or `undefined` when it is malformed.
 *
 * `WID-002` and `WID-2` have the one key `WID-2`. Brackets are not accepted: the heading
 * patterns remove them before they call this function.
 */
export function canonical(id: string): string | undefined {
  const m = ID.exec(id);
  if (!m) return undefined;
  return m[3] === undefined ? `${m[1]}-${Number(m[2])}` : `${m[1]}-${Number(m[2])}.${Number(m[3])}`;
}

/** Renders a canonical key in the published form, such as `WID-002.01`. */
export function render(key: string): string {
  const m = ID.exec(key)!;
  const req = `${m[1]}-${m[2].padStart(3, "0")}`;
  return m[3] === undefined ? req : `${req}.${m[3].padStart(2, "0")}`;
}

/**
 * Reports whether a number has at least `width` digits and no extra leading zero.
 *
 * The all-zero number is well formed, as in the store's checker.
 */
export const wellFormedNumber = (digits: string, width: number): boolean =>
  digits === String(Number(digits)).padStart(width, "0");
