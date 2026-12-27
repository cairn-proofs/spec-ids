/**
 * The input and output of every command function.
 *
 * A command does no I/O. It takes the working tree and the base ref as in-memory file maps
 * and returns the lines to write, the exit status, and the new ledger text when it edits
 * the ledger and succeeds.
 */
import type { Files } from "../markdown.ts";

/** The files of a command: the working tree and, for `check` and `sync`, the base ref. */
export interface CommandInput {
  /** Repository-relative path -> file text, including `openspec/spec-ids.yaml`. */
  files: Files;
  /** The main specs at the base ref, or an `Error` when the ref cannot be read. */
  base?: Files | Error;
}

/** The result of a command, ready for the caller to write. */
export interface CommandResult {
  /** Result lines for standard output. */
  stdout: string[];
  /** Failure lines for standard error. */
  stderr: string[];
  /** 0 on success, 1 on a failure. Usage errors are the command-line layer's status 2. */
  code: 0 | 1;
  /** The new ledger text, present only when the command edits the ledger and succeeds. */
  ledger?: string;
}
