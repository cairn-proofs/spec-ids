/**
 * Edits the text of `openspec/spec-ids.yaml` in place.
 *
 * Each edit parses the document, splices new text at the offsets of the node that changes,
 * and leaves every other byte alone. The functions never call `Document.toString()`, which
 * would fold long `reason` values again and change lines that the edit does not touch.
 *
 * After each edit the new text goes through `parseLedger`. A failure means a defect in the
 * edit, so the function throws and the caller writes nothing.
 */
import YAML from "yaml";

import { canonical, LEDGER } from "./ids.ts";
import { parseLedger } from "./ledger.ts";

/** A retired entry to add to the ledger. */
export interface RetiredEntry {
  /** The published identifier, such as `WID-004`. */
  id: string;
  /** The reason for the retirement. It holds no line break. */
  reason: string;
  /** The published identifier that replaces the retired one, when given. */
  replacedBy?: string;
}

/**
 * An expected refusal to add an entry to a flow collection that already has entries.
 *
 * A flow collection needs flow-form insertion with its own quoting rules. A refusal writes
 * nothing and keeps the layout of the file.
 */
export class LedgerEditRefusal extends Error {
  /** The ledger key whose collection is in flow form. */
  readonly key: "prefixes" | "retired";

  constructor(key: "prefixes" | "retired") {
    super(`${LEDGER}: ${key} is a flow collection with entries; edit it by hand.`);
    this.name = "LedgerEditRefusal";
    this.key = key;
  }
}

/** Renders a scalar value on one line, with YAML quoting when the value needs it. */
const scalar = (value: string): string => YAML.stringify(value, { lineWidth: 0 }).trimEnd();

/** Returns the white space at the start of the line that holds `offset`. */
function lineIndent(text: string, offset: number): string {
  const lineStart = text.lastIndexOf("\n", offset - 1) + 1;
  return /^[ \t]*/.exec(text.slice(lineStart))![0];
}

/**
 * Replaces the range `[start, end)` with `block` and keeps the line structure around it.
 *
 * The block starts on a new line when the text before the range is not at a line start.
 * It ends with a line break when it starts at a line start, when the text after the range
 * continues on the same line, or when the file ended with a line break.
 */
function replaceRange(text: string, start: number, end: number, block: string): string {
  const before = text.slice(0, start);
  const after = text.slice(end);
  const atLineStart = before === "" || before.endsWith("\n");
  const lead = atLineStart ? "" : "\n";
  // A block that starts at a line start fills whole lines, so it needs its own line break
  // even when a blank line follows. Otherwise the line break of that blank line ends the block.
  const trail =
    after === "" ? (text.endsWith("\n") ? "\n" : "") : !atLineStart && after.startsWith("\n") ? "" : "\n";
  const head = lead === "" ? before : before.replace(/[ \t]+$/, "");
  return head + lead + block + trail + after;
}

/** Inserts `block` at `offset`, with the line rules of `replaceRange`. */
function insertAt(text: string, offset: number, block: string): string {
  return replaceRange(text, offset, offset, block);
}

/**
 * Replaces an empty flow collection with `block` and keeps the comments in and after it.
 *
 * Comments inside the collection go before the new entries. A comment on the closing line
 * stays on the key line. When both exist, the inside comments move above the key so that
 * their order stays the same.
 */
function replaceEmptyFlow(
  text: string,
  node: YAML.Node,
  block: string,
  open: "{" | "[",
  close: "}" | "]",
): string {
  const [start, end] = node.range!;
  const lineEnd = text.indexOf("\n", end);
  const afterLine = text.slice(end, lineEnd === -1 ? text.length : lineEnd);
  const hasTrailingComment = /^[ \t]*#/.test(afterLine);
  const raw = text.slice(start, end);
  const openAt = raw.indexOf(open);
  const closeAt = raw.lastIndexOf(close);
  const inner = openAt === -1 || closeAt < openAt ? "" : raw.slice(openAt + 1, closeAt);
  const comments: string[] = [];
  for (const [index, line] of inner.split("\n").entries()) {
    const hash = line.indexOf("#");
    if (hash === -1) continue;
    // A comment after the opening bracket has no indentation of its own. A comment on a
    // later line keeps the indentation that it had inside the collection.
    comments.push(index === 0 ? `  ${line.slice(hash)}` : line);
  }
  if (comments.length === 0 && !hasTrailingComment) {
    return replaceRange(text, start, end, block);
  }

  const lineStart = text.lastIndexOf("\n", start - 1) + 1;
  const keyLine = text.slice(lineStart, start).trimEnd();
  const suffix = lineEnd === -1 ? "" : text.slice(lineEnd);
  if (hasTrailingComment) {
    const beforeKey = comments.length === 0 ? "" : `${comments.join("\n")}\n`;
    return (
      text.slice(0, lineStart) + beforeKey + keyLine + afterLine + "\n" + block + suffix
    );
  }
  return text.slice(0, lineStart) + keyLine + "\n" + comments.join("\n") + "\n" + block + suffix;
}

/** Throws when the parse of an edited ledger fails or does not hold the new value. */
function verify(text: string, holds: (ledger: NonNullable<ReturnType<typeof parseLedger>>) => boolean): string {
  const failures: string[] = [];
  const ledger = parseLedger(text, failures);
  if (!ledger || failures.length > 0 || !holds(ledger)) {
    throw new Error(`the ledger edit produced an invalid ledger: ${failures.join(" ") || "value missing"}`);
  }
  return text;
}

/**
 * Sets `next` of `prefix` and returns the new ledger text.
 *
 * Only the scalar of `next` changes. Throws when the prefix has no `next` scalar.
 */
export function setNext(text: string, prefix: string, next: number): string {
  const doc = YAML.parseDocument(text);
  const node = doc.getIn(["prefixes", prefix, "next"], true);
  if (!YAML.isScalar(node) || typeof node.value !== "number") {
    throw new Error(`cannot find next of prefix ${prefix}`);
  }
  const edited = text.slice(0, node.range![0]) + String(next) + text.slice(node.range![1]);
  return verify(edited, (ledger) => ledger.prefixes.get(prefix)?.next === next);
}

/**
 * Adds a prefix entry after the last prefix entry and returns the new ledger text.
 *
 * An empty flow map is replaced by a block map. A flow map with entries is refused. The
 * indent of a new entry is the indent of the first key of the map, or two spaces when the
 * map is empty.
 */
export function addPrefix(text: string, prefix: string, capability: string): string {
  const doc = YAML.parseDocument(text);
  const prefixes = doc.get("prefixes", true);
  const entry = `${prefix}:\n  capability: ${scalar(capability)}\n  next: 1`;
  let edited: string;
  if (YAML.isMap(prefixes)) {
    if (prefixes.flow && prefixes.items.length > 0) throw new LedgerEditRefusal("prefixes");
    if (prefixes.items.length === 0) {
      const block = `  ${entry.replace(/\n/g, "\n  ")}`;
      edited = replaceEmptyFlow(text, prefixes, block, "{", "}");
    } else {
      const last = prefixes.items[prefixes.items.length - 1];
      const key = last.key as YAML.Scalar;
      const value = last.value as YAML.Node | null;
      const offset = (value?.range ?? key.range)![2];
      const indent = lineIndent(text, key.range![0]);
      const block = `${indent}${entry.replace(/\n/g, `\n${indent}`)}`;
      edited = insertAt(text, offset, block);
    }
  } else if (YAML.isScalar(prefixes) && prefixes.value === null) {
    edited = insertAt(text, prefixes.range![0], `  ${entry.replace(/\n/g, "\n  ")}`);
  } else {
    throw new Error("cannot find the prefixes map");
  }
  return verify(edited, (ledger) => {
    const added = ledger.prefixes.get(prefix);
    return added?.capability === capability && added.next === 1;
  });
}

/**
 * Adds a retired entry after the last retired entry and returns the new ledger text.
 *
 * An empty flow list is replaced by a block list. A flow list with entries is refused. The
 * indent of a new item is the indent of the first item of the list, or two spaces when the
 * list is empty.
 */
export function addRetired(text: string, entry: RetiredEntry): string {
  const doc = YAML.parseDocument(text);
  const retired = doc.get("retired", true);
  const id = scalar(entry.id);
  const reason = scalar(entry.reason);
  const lines = [`- id: ${id}`, `  reason: ${reason}`];
  if (entry.replacedBy !== undefined) lines.push(`  replaced_by: ${scalar(entry.replacedBy)}`);
  const item = lines.join("\n");
  let edited: string;
  if (YAML.isSeq(retired)) {
    if (retired.flow && retired.items.length > 0) throw new LedgerEditRefusal("retired");
    if (retired.items.length === 0) {
      const block = `  ${item.replace(/\n/g, "\n  ")}`;
      edited = replaceEmptyFlow(text, retired, block, "[", "]");
    } else {
      const last = retired.items[retired.items.length - 1] as YAML.Node;
      const indent = lineIndent(text, last.range![0]);
      edited = insertAt(text, last.range![2], `${indent}${item.replace(/\n/g, `\n${indent}`)}`);
    }
  } else if (YAML.isScalar(retired) && retired.value === null) {
    edited = insertAt(text, retired.range![0], `  ${item.replace(/\n/g, "\n  ")}`);
  } else {
    throw new Error("cannot find the retired list");
  }
  const key = canonical(entry.id)!;
  return verify(edited, (ledger) => {
    const added = ledger.retired.get(key);
    return (
      added?.reason === entry.reason &&
      added.replacedBy === (entry.replacedBy === undefined ? undefined : canonical(entry.replacedBy))
    );
  });
}
