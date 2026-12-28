/**
 * The command-line `init` command.
 */
import { init } from "../../commands/init.ts";
import { run as runCommand } from "../run.ts";

/** Runs `spec-ids init` and returns its exit status. */
export function run(): Promise<number> {
  return Promise.resolve(
    runCommand({ invoke: (input) => init(input), needsBase: false, create: true }),
  );
}
