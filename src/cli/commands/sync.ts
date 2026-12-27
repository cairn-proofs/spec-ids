/**
 * The command-line `sync` command.
 */
import { sync } from "../../commands/sync.ts";
import { run as runCommand } from "../run.ts";

/** Runs `spec-ids sync [--base <ref>]`. */
export function run(values: Record<string, string | undefined>): Promise<number> {
  return Promise.resolve(
    runCommand({ invoke: (input) => sync(input), needsBase: true, baseRef: values.base ?? "HEAD" }),
  );
}
