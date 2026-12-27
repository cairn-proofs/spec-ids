/**
 * The command-line `new` command.
 */
import { newId } from "../../commands/new.ts";
import { run as runCommand } from "../run.ts";

/** Runs `spec-ids new <PREFIX>` or `spec-ids new <PREFIX-NNN>`. */
export function run(
  _values: Record<string, string | undefined>,
  positionals: string[],
): Promise<number> {
  return Promise.resolve(
    runCommand({ invoke: (input) => newId(input, positionals[0]), needsBase: false }),
  );
}
