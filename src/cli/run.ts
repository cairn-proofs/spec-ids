/**
 * Runs one command in the project of the current directory.
 *
 * This module reads the project, calls a command function, writes its output and writes a
 * new ledger atomically. A temporary file in the ledger directory and a rename leave the
 * old ledger or the new one after a crash. In create mode, a hard link publishes the
 * completed temporary file without replacing an existing file.
 */
import fs from "node:fs";
import path from "node:path";

import { LEDGER } from "../ids.ts";
import { LedgerEditRefusal } from "../ledger-edit.ts";
import type { CommandInput, CommandResult } from "../commands/types.ts";
import { readBase, readRepository } from "../repo.ts";

/** The options of one run. */
export interface RunOptions {
  /** The command function, applied to the files of the working tree and the base ref. */
  invoke: (input: CommandInput) => CommandResult;
  /** Whether the command reads the base ref. */
  needsBase: boolean;
  /** The base ref, when `needsBase` is true. */
  baseRef?: string;
  /**
   * Whether the command creates the ledger instead of replacing it.
   *
   * Only `init` sets it. The write fails when the ledger path exists, also when another
   * process creates the file after the read.
   */
  create?: boolean;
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
 *
 * In create mode, a hard link publishes the complete temporary file and fails with
 * `EEXIST` when the ledger path exists. A file system without hard links falls back to
 * an existence check and a rename, which can replace a file created between those calls.
 */
export function run({ invoke, needsBase, baseRef, create }: RunOptions): number {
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
    const ledgerPath = `${root}/${LEDGER}`;
    const temporaryPath = `${ledgerPath}.tmp-${process.pid}`;
    try {
      if (create) {
        fs.mkdirSync(path.dirname(ledgerPath), { recursive: true });
        fs.writeFileSync(temporaryPath, result.ledger);
        try {
          // A hard link publishes the complete file and fails when the path exists.
          fs.linkSync(temporaryPath, ledgerPath);
        } catch (error) {
          const code = (error as NodeJS.ErrnoException).code;
          if (code === "EEXIST") {
            writeLine(process.stderr, `${LEDGER} already exists.`);
            return 1;
          }
          if (code !== "EPERM" && code !== "ENOSYS" && code !== "ENOTSUP" && code !== "EOPNOTSUPP") {
            throw error;
          }
          // A file system without hard links cannot make the check and the publish one
          // operation. The existence check keeps the refusal in the usual case.
          if (fs.existsSync(ledgerPath)) {
            writeLine(process.stderr, `${LEDGER} already exists.`);
            return 1;
          }
          fs.renameSync(temporaryPath, ledgerPath);
        }
      } else {
        fs.writeFileSync(temporaryPath, result.ledger);
        fs.renameSync(temporaryPath, ledgerPath);
      }
    } catch (error) {
      writeLine(process.stderr, (error as Error).message);
      return 1;
    } finally {
      try {
        fs.rmSync(temporaryPath, { force: true });
      } catch {
        // The temporary file is not the ledger. Its removal is best effort.
      }
    }
  }
  for (const line of result.stderr) writeLine(process.stderr, line);
  for (const line of result.stdout) writeLine(process.stdout, line);
  return result.code;
}
