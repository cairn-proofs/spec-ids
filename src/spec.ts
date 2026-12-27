/**
 * Parses the requirement and scenario headings of OpenSpec specs.
 */
import { canonical, render, REQUIREMENT_ID, SCENARIO_ID, wellFormedNumber } from "./ids.ts";
import {
  type Files,
  headingText,
  REQUIREMENT_MARKER,
  SCENARIO_MARKER,
  SPEC_PATH,
  proseLines,
} from "./markdown.ts";

/** One requirement or scenario heading of a spec. */
export interface Heading {
  /** Repository-relative path of the spec. */
  file: string;
  /** 1-based line number of the heading. */
  line: number;
  /** The heading text after the marker, including the identifier. */
  text: string;
  /** Canonical identifier, such as `WID-2` or `WID-2.1`. Absent when malformed. */
  id?: string;
  /** The prefix of a well-formed identifier. */
  prefix?: string;
  /** Whether the heading is a requirement or a scenario. */
  kind: "requirement" | "scenario";
}

/** The groups of `REQUIREMENT_ID`: bracketed `p`/`n`, then bare `p`/`n`. */
function requirementParts(m: RegExpExecArray): { prefix: string; digits: string } {
  return m[1] === undefined ? { prefix: m[3], digits: m[4] } : { prefix: m[1], digits: m[2] };
}

/** The groups of `SCENARIO_ID`: bracketed `p`/`n`/`m`, then bare `p`/`n`/`m`. */
function scenarioParts(m: RegExpExecArray): { prefix: string; digits: string; sub: string } {
  return m[1] === undefined
    ? { prefix: m[4], digits: m[5], sub: m[6] }
    : { prefix: m[1], digits: m[2], sub: m[3] };
}

/**
 * Parses one spec.
 *
 * Returns every requirement and scenario heading and the failures of the malformed ones.
 * A scenario must be under the requirement that its identifier names. `current` is the
 * nearest requirement heading above, identified or not.
 */
export function parseSpec(file: string, text: string): { headings: Heading[]; bad: string[] } {
  const headings: Heading[] = [];
  const bad: string[] = [];
  let current: Heading | undefined;
  for (const [line, prose] of proseLines(text)) {
    const req = headingText(prose, REQUIREMENT_MARKER);
    if (req !== undefined) {
      const m = REQUIREMENT_ID.exec(req);
      const parts = m ? requirementParts(m) : undefined;
      const ok = parts !== undefined && wellFormedNumber(parts.digits, 3);
      current = {
        file,
        line,
        text: req,
        kind: "requirement",
        id: ok ? `${parts.prefix}-${Number(parts.digits)}` : undefined,
        prefix: ok ? parts.prefix : undefined,
      };
      headings.push(current);
      if (!ok) {
        bad.push(`[requirement-id] ${file}: requirement heading "${req}" has no well-formed identifier.`);
      }
      continue;
    }
    const sc = headingText(prose, SCENARIO_MARKER);
    if (sc === undefined) continue;
    const m = SCENARIO_ID.exec(sc);
    const parts = m ? scenarioParts(m) : undefined;
    const ok =
      parts !== undefined && wellFormedNumber(parts.digits, 3) && wellFormedNumber(parts.sub, 2);
    const heading: Heading = {
      file,
      line,
      text: sc,
      kind: "scenario",
      id: ok ? `${parts.prefix}-${Number(parts.digits)}.${Number(parts.sub)}` : undefined,
      prefix: ok ? parts.prefix : undefined,
    };
    headings.push(heading);
    if (!ok) {
      bad.push(`[scenario-id] ${file}: scenario heading "${sc}" has no well-formed identifier.`);
    } else if (current?.id !== `${parts.prefix}-${Number(parts.digits)}`) {
      bad.push(
        `[scenario-parent] ${file}: scenario heading "${sc}" is under ${
          current?.id ? render(current.id) : "no identified requirement"
        }.`,
      );
    }
  }
  return { headings, bad };
}

/**
 * Parses every main spec of a file map, in path order.
 *
 * Change specs and other Markdown files are not main specs and are skipped.
 */
export function parseSpecs(files: Files): Heading[] {
  const headings: Heading[] = [];
  for (const file of Object.keys(files).filter((file) => SPEC_PATH.test(file)).sort()) {
    headings.push(...parseSpec(file, files[file]).headings);
  }
  return headings;
}

/** A canonical identifier, exported for callers that compare heading identifiers. */
export { canonical };
