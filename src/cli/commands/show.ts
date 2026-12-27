/**
 * The command-line `show` command.
 */
import { show } from "../../commands/show.ts";
import { run as runCommand } from "../run.ts";

/** Runs `spec-ids show <ID>`. */
export function run(
  _values: Record<string, string | undefined>,
  positionals: string[],
): Promise<number> {
  return Promise.resolve(
    runCommand({ invoke: (input) => show(input, positionals[0]), needsBase: false }),
  );
}
