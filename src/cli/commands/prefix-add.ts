/**
 * The command-line `prefix add` command.
 */
import { prefixAdd } from "../../commands/prefix-add.ts";
import { run as runCommand } from "../run.ts";

/** Runs `spec-ids prefix add <PREFIX> --capability <name>`. */
export function run(
  values: Record<string, string | undefined>,
  positionals: string[],
): Promise<number> {
  return Promise.resolve(
    runCommand({
      invoke: (input) => prefixAdd(input, positionals[0], values.capability!),
      needsBase: false,
    }),
  );
}
