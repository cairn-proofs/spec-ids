/**
 * The command-line `retire` command.
 */
import { retire } from "../../commands/retire.ts";
import { run as runCommand } from "../run.ts";

/** Runs `spec-ids retire <ID> --reason <text> [--replaced-by <ID>]`. */
export function run(
  values: Record<string, string | undefined>,
  positionals: string[],
): Promise<number> {
  return Promise.resolve(
    runCommand({
      invoke: (input) => retire(input, positionals[0], values.reason!, values["replaced-by"]),
      needsBase: false,
    }),
  );
}
