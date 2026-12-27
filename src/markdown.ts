/**
 * Helpers that read spec Markdown: prose lines, code removal, heading anchors and links.
 *
 * Every pattern in this module is anchored or starts with a literal and has no nested
 * quantifier, so a match takes time linear in the length of the line.
 */
import GithubSlugger from "github-slugger";

/** Repository-relative path -> file text. */
export type Files = Record<string, string>;

/** A main spec: `openspec/specs/<capability>/spec.md`. */
export const SPEC_PATH = /^openspec\/specs\/([^/]+)\/spec\.md$/;

/** The marker of a requirement heading. */
export const REQUIREMENT_MARKER = "### Requirement:";

/** The marker of a scenario heading. */
export const SCENARIO_MARKER = "#### Scenario:";

/**
 * A Markdown inline link target, with an optional title.
 *
 * The target holds no `(`, `)` or `]`, so a line that repeats `](` cannot make the match
 * scan the rest of the line from each occurrence.
 */
export const LINK = /\]\(([^()\s\]]+)(?:\s+"[^"]*")?\)/g;

/** The fence of a code block: three backticks or three tildes after optional white space. */
const FENCE = /^\s*(?:```|~~~)/;

/** The code spans of a line, removed so that their text is not spec text. */
const CODE_SPAN = /`[^`]*`/g;

/** A heading start: one to six `#` characters and the white space after them. */
const HEADING_START = /^#{1,6}\s+/;

/**
 * Returns the text after `marker` at the start of `line`, or `undefined` when the line does
 * not start with the marker.
 *
 * This replaces `^### Requirement:\s*(.*)$`, whose two adjacent quantifiers backtrack once
 * for each space of a line that cannot match.
 */
export function headingText(line: string, marker: string): string | undefined {
  if (!line.startsWith(marker)) return undefined;
  return line.slice(marker.length).trimStart();
}

/**
 * Returns the lines outside fenced code blocks, each with its 1-based line number.
 *
 * A fence line starts a block when no block is open and ends it when a block is open. The
 * fence line itself is not prose.
 */
export function proseLines(text: string): Array<[number, string]> {
  const out: Array<[number, string]> = [];
  let fenced = false;
  text.split("\n").forEach((line, index) => {
    if (FENCE.test(line)) fenced = !fenced;
    else if (!fenced) out.push([index + 1, line]);
  });
  return out;
}

/** Removes the inline code spans of a line. */
export const withoutCode = (line: string): string => line.replace(CODE_SPAN, "");

/**
 * Returns the github-slugger anchors of every heading in a Markdown file.
 *
 * The closing sequence of a heading is removed with string functions: `trimEnd`, then the
 * trailing `#` characters, then `trimEnd` again. The ported pattern
 * `^#{1,6}\s+(.*?)\s*#*\s*$` is quadratic on a heading with a long run of spaces.
 */
export function anchors(text: string): Set<string> {
  const slugger = new GithubSlugger();
  const out = new Set<string>();
  for (const [, line] of proseLines(text)) {
    const start = HEADING_START.exec(line);
    if (!start) continue;
    let heading = line.slice(start[0].length).trimEnd();
    heading = heading.replace(/#+$/, "").trimEnd();
    out.add(slugger.slug(heading.replace(/`/g, "")));
  }
  return out;
}

/**
 * Yields each link target of a line, without code spans.
 *
 * The caller decides whether the target names a spec heading.
 */
export function* links(line: string): Generator<string> {
  for (const [, target] of withoutCode(line).matchAll(LINK)) yield target;
}
