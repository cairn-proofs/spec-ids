/**
 * Runs one command in the project of the current directory.
 *
 * This module reads the project, calls a command function, writes its output and writes a
 * new ledger atomically. A temporary file in the ledger directory and a rename leave the
 * old ledger or the new one after a crash.
 */
import fs from "node:fs";

import { LEDGER } from "../ids.ts";
import { LedgerEditRefusal } from "../ledger-edit.ts";
import type { CommandResult } from "../commands/types.ts";
import { readBase, readRepository } from "../repo.ts";

/** The options of one run. */
export interface RunOptions {
  /** The command function, applied to the files of the working tree and the base ref. */
  invoke: (input: { files: Record<string, string>; base?: Record<string, string> | Error }) => CommandResult;
  /** Whether the command reads the base ref. */
  needsBase: boolean;
  /** The base ref, when `needsBase` is true. */
  baseRef?: string;
}

/** Writes one line to a stream, with a line break. */
const writeLine = (stream: NodeJS.WriteStream, line: string): void => {
  stream.write(`${line}\n`);
};

/**
 * Runs a command and returns its exit status.
 *
 * A read failure, a refused ledger edit, a defect in an edit, and a failed ledger write
 * each give status 1 with a message on standard error. The old ledger stays when a write
 * fails.
 */
export function run({ invoke, needsBase, baseRef }: RunOptions): number {
  const root = process.cwd();
  let files: Record<string, string>;
  try {
    files = readRepository(root, [LEDGER]);
  } catch (error) {
    writeLine(process.stderr, (error as Error).message);
    return 1;
  }
  const base = needsBase ? readBase(root, baseRef ?? "HEAD") : undefined;

  let result: CommandResult;
  try {
    result = invoke({ files, base });
  } catch (error) {
    if (error instanceof LedgerEditRefusal) {
      writeLine(process.stderr, error.message);
    } else {
      writeLine(process.stderr, `internal error: ${(error as Error).message}`);
    }
    return 1;
  }

  if (result.ledger !== undefined) {
    const temporary = `${LEDGER}.tmp-${process.pid}`;
    try {
      fs.writeFileSync(`${root}/${temporary}`, result.ledger);
      fs.renameSync(`${root}/${temporary}`, `${root}/${LEDGER}`);
    } catch (error) {
      try {
        fs.rmSync(`${root}/${temporary}`, { force: true });
      } catch {
        // The temporary file is not the ledger. Its removal is best effort.
      }
      writeLine(process.stderr, (error as Error).message);
      return 1;
    }
  }
  for (const line of result.stderr) writeLine(process.stderr, line);
  for (const line of result.stdout) writeLine(process.stdout, line);
  return result.code;
}
