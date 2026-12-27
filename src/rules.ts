/**
 * Runs the identifier rules on the main specs, the ledger and the base ref.
 *
 * `checkSpecIds` is a pure function of its file maps. Each failure starts with the name of
 * its rule, such as `[prefix]` or `[vanished-scenario]`, and the order is the order of the
 * issue's rule table.
 */
import path from "node:path";

import { canonical, CITATION, LEDGER, render, REQUIREMENT_ID } from "./ids.ts";
import { isRetired, parseLedger } from "./ledger.ts";
import {
  anchors,
  type Files,
  headingText,
  LINK,
  proseLines,
  REQUIREMENT_MARKER,
  SPEC_PATH,
  withoutCode,
} from "./markdown.ts";
import { type Heading, parseSpec } from "./spec.ts";

/** One bracketed identifier in prose, with its place. */
export interface Citation {
  /** Repository-relative path of the document. */
  file: string;
  /** 1-based line number. */
  line: number;
  /** The canonical identifier. */
  id: string;
  /** The identifier as the document writes it, without brackets. */
  cited: string;
}

/** The main specs of a file map, in path order. */
const mainSpecs = (files: Files): string[] => Object.keys(files).filter((file) => SPEC_PATH.test(file)).sort();

/** The Markdown files that the citation and link rules read. */
const sources = (files: Files): string[] =>
  Object.keys(files)
    .filter(
      (file) =>
        file.endsWith(".md") && (file.startsWith("openspec/specs/") || file.startsWith("docs/")),
    )
    .sort();

/**
 * Yields every bracketed identifier in the prose of the specs and docs, with its file and
 * line, whether or not the ledger has its prefix.
 *
 * Code spans and fenced code blocks are not prose. A caller that checks its own citations
 * applies its own ledger to this stream.
 */
export function* citations(files: Files): Generator<Citation> {
  for (const file of sources(files)) {
    for (const [line, raw] of proseLines(files[file])) {
      for (const [, cited] of withoutCode(raw).matchAll(CITATION)) {
        yield { file, line, id: canonical(cited)!, cited };
      }
    }
  }
}

/**
 * Runs every spec-ids rule.
 *
 * `files` holds `openspec/` and `docs/`, including the ledger. `base` holds the main specs
 * at the base ref, or an `Error` when the ref cannot be read. The returned lines are in the
 * order of the rule table: heading failures, duplicate identifiers, ledger failures,
 * prefix, next, missing-id, vanished identifiers, retired identifiers, citations, links,
 * and forward citations.
 */
export function checkSpecIds(files: Files, base: Files | Error): string[] {
  const failures: string[] = [];

  const specs = mainSpecs(files);
  const headings: Heading[] = [];
  for (const file of specs) {
    const parsed = parseSpec(file, files[file]);
    headings.push(...parsed.headings);
    failures.push(...parsed.bad);
  }
  const identified = headings.filter((heading) => heading.id !== undefined);
  const live = new Map<string, Heading[]>();
  for (const heading of identified) live.set(heading.id!, [...(live.get(heading.id!) ?? []), heading]);

  // duplicate-id: one heading per identifier.
  for (const [id, owners] of live) {
    if (owners.length > 1) {
      failures.push(
        `[duplicate-id] ${render(id)} is on ${owners.length} headings: ${owners
          .map((heading) => `${heading.file} "${heading.text}"`)
          .join(", ")}.`,
      );
    }
  }

  const ledger = parseLedger(files[LEDGER], failures);

  if (ledger) {
    // prefix: one prefix per capability, and every heading of a capability uses it.
    const prefixOf = new Map<string, string[]>();
    for (const [prefix, { capability }] of ledger.prefixes) {
      prefixOf.set(capability, [...(prefixOf.get(capability) ?? []), prefix]);
    }
    for (const [capability, prefixes] of prefixOf) {
      if (prefixes.length > 1) {
        failures.push(
          `[prefix] capability ${capability} has ${prefixes.length} prefixes: ${prefixes.join(", ")}.`,
        );
      }
    }
    for (const file of specs) {
      const capability = SPEC_PATH.exec(file)![1];
      const prefixes = prefixOf.get(capability) ?? [];
      if (prefixes.length === 0) {
        failures.push(`[prefix] capability ${capability} has no prefix in ${LEDGER}.`);
        continue;
      }
      for (const heading of identified.filter(
        (candidate) => candidate.file === file && !prefixes.includes(candidate.prefix!),
      )) {
        failures.push(
          `[prefix] ${file}: heading "${heading.text}" uses ${heading.prefix}, not the prefix ${
            prefixes[0]
          } of ${capability}.`,
        );
      }
    }

    // next: a requirement number is below the high-water mark of its prefix.
    for (const heading of identified.filter((candidate) => candidate.kind === "requirement")) {
      const entry = ledger.prefixes.get(heading.prefix!);
      const number = Number(heading.id!.split("-")[1]);
      if (entry && number >= entry.next) {
        failures.push(
          `[next] ${heading.file}: heading "${heading.text}" is at or above next (${entry.next}) for ${
            heading.prefix
          }.`,
        );
      }
    }

    // missing-id: each requirement number below next is live or retired.
    for (const [prefix, { next }] of ledger.prefixes) {
      for (let number = 1; number < next; number++) {
        const id = `${prefix}-${number}`;
        if (!live.has(id) && !ledger.retired.has(id)) {
          failures.push(`[missing-id] ${render(id)} is neither live nor retired.`);
        }
      }
    }

    // vanished-scenario: each identifier at the base ref is live or retired. A requirement
    // below next is the job of missing-id, so it is skipped here.
    if (base instanceof Error) {
      failures.push(`[vanished-scenario] cannot read the main specs at the base ref: ${base.message}`);
    } else {
      const before = new Map<string, Heading>();
      for (const [file, text] of Object.entries(base)) {
        if (!SPEC_PATH.test(file)) continue;
        for (const heading of parseSpec(file, text).headings) {
          if (heading.id) before.set(heading.id, heading);
        }
      }
      for (const id of [...before.keys()].sort()) {
        if (live.has(id) || isRetired(ledger, id)) continue;
        const heading = before.get(id)!;
        if (heading.kind === "requirement") {
          const entry = ledger.prefixes.get(heading.prefix!);
          if (entry && Number(id.split("-")[1]) < entry.next) continue;
        }
        failures.push(
          `[vanished-scenario] ${render(id)} is in the base specs and is neither live nor retired.`,
        );
      }
    }

    // retired-reuse and replaced-by: retired identifiers stay retired, and relocations
    // point to live ones.
    for (const [id, { replacedBy }] of ledger.retired) {
      for (const heading of live.get(id) ?? []) {
        failures.push(
          `[retired-reuse] ${heading.file}: heading "${heading.text}" uses the retired identifier ${render(
            id,
          )}.`,
        );
      }
      if (replacedBy !== undefined && !live.has(replacedBy)) {
        failures.push(
          `[replaced-by] retired ${render(id)} has replaced_by ${render(replacedBy)}, which is not live.`,
        );
      }
    }
  }

  // citation and link: citations and spec links in openspec/specs/ and docs/ resolve.
  const anchorCache = new Map<string, Set<string>>();
  for (const file of sources(files)) {
    for (const [lineNo, raw] of proseLines(files[file])) {
      const line = withoutCode(raw);
      for (const [, cited] of line.matchAll(CITATION)) {
        const key = canonical(cited)!;
        const prefix = key.split("-")[0];
        // Only ledger prefixes make a citation. [CM-8] is a NIST control, not an identifier.
        if (ledger?.prefixes.has(prefix) && !live.has(key) && !isRetired(ledger, key)) {
          failures.push(`[citation] ${file}:${lineNo}: citation [${cited}] is neither live nor retired.`);
        }
      }
      for (const [, target] of line.matchAll(LINK)) {
        if (/^[a-z]+:/i.test(target) || target.startsWith("#") || !target.includes("#")) continue;
        const [href, anchor] = target.split("#", 2);
        const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(file), href));
        if (!SPEC_PATH.test(resolved)) continue;
        if (!anchorCache.has(resolved)) {
          anchorCache.set(resolved, files[resolved] === undefined ? new Set() : anchors(files[resolved]));
        }
        if (!anchorCache.get(resolved)!.has(anchor)) {
          failures.push(`[link] ${file}:${lineNo}: link ${target} names no heading in ${resolved}.`);
        }
      }
    }
  }

  // forward-citation: a requirement block, with its scenarios, cites only requirements
  // above it in its file.
  for (const file of specs) {
    const position = new Map<string, number>();
    for (const heading of identified.filter(
      (candidate) => candidate.file === file && candidate.kind === "requirement",
    )) {
      if (!position.has(heading.id!)) position.set(heading.id!, position.size);
    }
    let citing: string | undefined;
    for (const [lineNo, raw] of proseLines(files[file])) {
      const req = headingText(raw, REQUIREMENT_MARKER);
      if (req !== undefined) {
        const m = REQUIREMENT_ID.exec(req);
        if (!m) {
          citing = undefined;
        } else {
          const prefix = m[1] ?? m[3];
          const digits = m[2] ?? m[4];
          citing = `${prefix}-${Number(digits)}`;
        }
        continue;
      }
      if (citing === undefined || !position.has(citing)) continue;
      for (const [, cited] of withoutCode(raw).matchAll(CITATION)) {
        const requirement = canonical(cited)!.split(".")[0];
        if (requirement === citing || !position.has(requirement)) continue;
        if (position.get(requirement)! > position.get(citing)!) {
          failures.push(
            `[forward-citation] ${file}:${lineNo}: ${render(citing)} cites ${cited}, which is below it.`,
          );
        }
      }
    }
  }

  return failures;
}
