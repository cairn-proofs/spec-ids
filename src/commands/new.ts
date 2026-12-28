/**
 * The `new` command: writes the next requirement identifier of a prefix or the next
 * scenario identifier of a requirement. It writes no file.
 */
import { canonical, LEDGER, PREFIX, render } from "../ids.ts";
import { commandLedger, liveAndOpenChangeHeadings } from "./common.ts";
import type { CommandInput, CommandResult } from "./types.ts";

/** The requirement number of a canonical identifier. */
const requirementNumber = (id: string): number => Number(id.split("-")[1].split(".")[0]);

/**
 * Computes the next identifier.
 *
 * A prefix argument gives a requirement identifier. A requirement argument gives a
 * scenario identifier. Open change specs count, archived change specs do not. Retired
 * numbers count, so the command never reuses one.
 */
export function newId({ files }: CommandInput, argument: string): CommandResult {
  const { ledger, failure } = commandLedger(files);
  if (failure) return failure;

  if (PREFIX.test(argument)) {
    const entry = ledger.prefixes.get(argument);
    if (!entry) {
      return {
        stdout: [],
        stderr: [
          `prefix ${argument} is not in ${LEDGER}. ` +
            `Run spec-ids prefix add ${argument} --capability <name> first.`,
        ],
        code: 1,
      };
    }
    let highest = 0;
    for (const heading of liveAndOpenChangeHeadings(files)) {
      if (heading.id && heading.prefix === argument) {
        highest = Math.max(highest, requirementNumber(heading.id));
      }
    }
    for (const id of ledger.retired.keys()) {
      if (id.startsWith(`${argument}-`)) highest = Math.max(highest, requirementNumber(id));
    }
    return {
      stdout: [render(`${argument}-${Math.max(entry.next, highest + 1)}`)],
      stderr: [],
      code: 0,
    };
  }

  const requirement = canonical(argument);
  if (!requirement || requirement.includes(".")) {
    return { stdout: [], stderr: [`${argument} is not a requirement identifier.`], code: 1 };
  }
  if (ledger.retired.has(requirement)) {
    return {
      stdout: [],
      stderr: [`requirement ${render(requirement)} is retired.`],
      code: 1,
    };
  }
  const headings = liveAndOpenChangeHeadings(files);
  if (!headings.some((heading) => heading.kind === "requirement" && heading.id === requirement)) {
    return {
      stdout: [],
      stderr: [
        `requirement ${render(requirement)} is not in the main specs or in an open change ` +
          `spec. Add its heading to a spec below openspec/changes/<change>/specs/ and run ` +
          `the command again.`,
      ],
      code: 1,
    };
  }
  let highest = 0;
  for (const heading of headings) {
    if (heading.kind === "scenario" && heading.id?.startsWith(`${requirement}.`)) {
      highest = Math.max(highest, Number(heading.id.split(".")[1]));
    }
  }
  for (const id of ledger.retired.keys()) {
    if (id.startsWith(`${requirement}.`)) highest = Math.max(highest, Number(id.split(".")[1]));
  }
  return {
    stdout: [render(`${requirement}.${highest + 1}`)],
    stderr: [],
    code: 0,
  };
}
