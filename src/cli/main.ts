#!/usr/bin/env node
/**
 * The entry of the `spec-ids` command.
 *
 * This module imports only Node built-ins. It holds the command table and the option table
 * of each command, parses the arguments, and loads the code of only the command that runs.
 * Thus `spec-ids --help` and `spec-ids <command> --help` load no YAML parser and no
 * command code, and an unknown option loads no command code.
 */
import process from "node:process";
import { parseArgs } from "node:util";

/** A prefix argument: two or more uppercase ASCII letters. */
const PREFIX = /^[A-Z]{2,}$/;

/** A bare identifier argument. Brackets belong to headings and citations, not arguments. */
const IDENTIFIER = /^([A-Z]{2,})-(\d+)(?:\.(\d+))?$/;

/** The usage text. */
const USAGE = `Usage: spec-ids <command> [options]

Commands:
  check [--base <ref>]                 Check the identifiers of the main specs.
  init                                 Create an empty ledger.
  new <PREFIX>                         Write the next requirement identifier.
  new <PREFIX-NNN>                     Write the next scenario identifier.
  prefix add <PREFIX> --capability <name>
                                       Add a prefix for a capability.
  retire <ID> --reason <text> [--replaced-by <ID>]
                                       Retire an identifier.
  show <ID>                            Show the state of an identifier.
  sync [--base <ref>]                  Raise next after a merge.

Options:
  --base <ref>        The base ref. Default: HEAD.
  --capability <name> The capability of a new prefix.
  --reason <text>     The reason for a retirement.
  --replaced-by <ID>  The identifier that replaces a retired one.
  --help              Write this usage.
  --version           Write the version.

Exit status: 0 on success, 1 on failing identifiers, 2 on a usage error.`;

/** A command module, loaded only when the command runs. */
interface CommandModule {
  /** The entry of the command module, called after validation. */
  run: (
    values: Record<string, string | undefined>,
    positionals: string[],
  ) => Promise<number>;
}

/** The arguments and the validator of one command. */
interface CommandSpec {
  /** The options that `parseArgs` accepts for the command. */
  options: Record<string, { type: "string" }>;
  /** Loads the command module, only after validation succeeds. */
  load: () => Promise<CommandModule>;
  /** Returns a usage error message, or `undefined` when the arguments are valid. */
  validate: (values: Record<string, string | undefined>, positionals: string[]) => string | undefined;
}

/** Rejects a count of positional arguments that is not `count`. */
const exact = (positionals: string[], count: number, form: string): string | undefined =>
  positionals.length === count ? undefined : `expected ${form}`;

/** Rejects a malformed `--base` value. */
const checkBase = (values: Record<string, string | undefined>): string | undefined => {
  const base = values.base;
  if (base === undefined) return undefined;
  return base === "" || base.startsWith("-") ? "--base needs a ref that is not empty and does not start with '-'" : undefined;
};

/** Rejects a malformed capability name. */
const checkCapability = (capability: string | undefined): string | undefined => {
  if (capability === undefined) return "prefix add needs --capability <name>";
  return capability === "." || capability === ".." || !/^[^\s/\\]+$/.test(capability)
    ? "--capability needs one path segment"
    : undefined;
};

/** Rejects a malformed reason. */
const checkReason = (reason: string | undefined): string | undefined => {
  if (reason === undefined) return "retire needs --reason <text>";
  return !reason.trim() || /[\r\n]/.test(reason) ? "--reason needs text on one line" : undefined;
};

/** Rejects a malformed identifier argument. */
const checkId = (id: string | undefined): string | undefined =>
  id !== undefined && IDENTIFIER.test(id) ? undefined : `malformed identifier: ${id ?? ""}`;

/** The command table, from command name to its options, loader and validator. */
const commands: Record<string, CommandSpec> = {
  check: {
    options: { base: { type: "string" } },
    load: () => import("./commands/check.ts"),
    validate: (values, positionals) => exact(positionals, 0, "spec-ids check [--base <ref>]") ?? checkBase(values),
  },
  init: {
    options: {},
    load: () => import("./commands/init.ts"),
    validate: (_values, positionals) => exact(positionals, 0, "spec-ids init"),
  },
  new: {
    options: {},
    load: () => import("./commands/new.ts"),
    validate: (_values, positionals) => {
      const count = exact(positionals, 1, "spec-ids new <PREFIX|PREFIX-NNN>");
      if (count) return count;
      const argument = positionals[0];
      if (PREFIX.test(argument)) return undefined;
      const m = IDENTIFIER.exec(argument);
      return m !== null && m[3] === undefined
        ? undefined
        : `new needs a prefix or a requirement identifier: ${argument}`;
    },
  },
  "prefix add": {
    options: { capability: { type: "string" } },
    load: () => import("./commands/prefix-add.ts"),
    validate: (values, positionals) => {
      const count = exact(positionals, 1, "spec-ids prefix add <PREFIX> --capability <name>");
      if (count) return count;
      if (!PREFIX.test(positionals[0])) return `malformed prefix: ${positionals[0]}`;
      return checkCapability(values.capability);
    },
  },
  retire: {
    options: { reason: { type: "string" }, "replaced-by": { type: "string" } },
    load: () => import("./commands/retire.ts"),
    validate: (values, positionals) => {
      const count = exact(positionals, 1, "spec-ids retire <ID> --reason <text> [--replaced-by <ID>]");
      if (count) return count;
      const id = checkId(positionals[0]);
      if (id) return id;
      const reason = checkReason(values.reason);
      if (reason) return reason;
      if (values["replaced-by"] !== undefined && !IDENTIFIER.test(values["replaced-by"])) {
        return `malformed identifier: ${values["replaced-by"]}`;
      }
      return undefined;
    },
  },
  show: {
    options: {},
    load: () => import("./commands/show.ts"),
    validate: (_values, positionals) => {
      const count = exact(positionals, 1, "spec-ids show <ID>");
      if (count) return count;
      return checkId(positionals[0]);
    },
  },
  sync: {
    options: { base: { type: "string" } },
    load: () => import("./commands/sync.ts"),
    validate: (values, positionals) => exact(positionals, 0, "spec-ids sync [--base <ref>]") ?? checkBase(values),
  },
};

/** Writes the shared usage text to standard output and returns status 0. */
function writeUsage(): number {
  process.stdout.write(`${USAGE}\n`);
  return 0;
}

/** Writes a usage error and returns status 2. */
function usageError(message: string): number {
  process.stderr.write(`${message}\n${USAGE}\n`);
  return 2;
}

/**
 * Returns true when the arguments ask for usage after a known command.
 * The check runs before parseArgs so an invalid sibling argument cannot hide `--help`.
 * After `--`, `--help` is a positional argument, not a request for the usage.
 */
function commandHelpRequested(args: string[]): boolean {
  if (args[0] !== "prefix" && !Object.hasOwn(commands, args[0])) return false;
  const end = args.indexOf("--", 1);
  return args.slice(1, end === -1 ? undefined : end).includes("--help");
}

/** Reads the version from package.json at the time of the call, then writes it. */
async function version(): Promise<number> {
  const fs = await import("node:fs");
  const pkg = JSON.parse(fs.readFileSync(new URL("../../package.json", import.meta.url), "utf8"));
  process.stdout.write(`${pkg.version}\n`);
  return 0;
}

const args = process.argv.slice(2);
if (args[0] === "--help") {
  process.exitCode = writeUsage();
} else if (args[0] === "--version") {
  process.exitCode = await version();
} else if (commandHelpRequested(args)) {
  process.exitCode = writeUsage();
} else {
  let name: string | undefined;
  let rest: string[];
  if (args[0] === "prefix") {
    name = args[1] === "add" ? "prefix add" : undefined;
    rest = args.slice(2);
  } else {
    name = args[0];
    rest = args.slice(1);
  }
  const spec = name !== undefined && Object.hasOwn(commands, name) ? commands[name] : undefined;
  if (!spec) {
    process.exitCode = usageError(name === undefined ? "missing command" : `unknown command: ${name}`);
  } else {
    let parsed: ReturnType<typeof parseArgs> | undefined;
    try {
      parsed = parseArgs({ args: rest, options: spec.options, allowPositionals: true, strict: true });
    } catch (error) {
      process.exitCode = usageError((error as Error).message);
    }
    if (parsed) {
      const values = parsed.values as Record<string, string | undefined>;
      const invalid = spec.validate(values, parsed.positionals);
      process.exitCode =
        invalid !== undefined
          ? usageError(invalid)
          : await spec.load().then((module) => module.run(values, parsed.positionals));
    }
  }
}
