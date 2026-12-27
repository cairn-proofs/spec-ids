/**
 * Reads a project from the file system and the main specs at a git ref.
 *
 * This is the only library module that does I/O. The command functions take the resulting
 * file maps, so a caller can run them on in-memory maps instead.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

import type { Files } from "./markdown.ts";
import { SPEC_PATH } from "./markdown.ts";

/**
 * Reads every Markdown file below `openspec/` and `docs/`, plus each of `extra` that exists.
 *
 * Paths in the result are repository-relative and use `/`. A missing directory is skipped.
 * An I/O error throws.
 */
export function readRepository(root: string, extra: string[] = []): Files {
  const files: Files = {};
  const walk = (dir: string): void => {
    for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
      const rel = path.posix.join(dir, entry.name);
      if (entry.isDirectory()) walk(rel);
      else if (rel.endsWith(".md")) files[rel] = fs.readFileSync(path.join(root, rel), "utf8");
    }
  };
  for (const dir of ["openspec", "docs"]) {
    if (fs.existsSync(path.join(root, dir))) walk(dir);
  }
  for (const rel of extra) {
    if (fs.existsSync(path.join(root, rel))) files[rel] = fs.readFileSync(path.join(root, rel), "utf8");
  }
  return files;
}

/**
 * Reads the main specs at `ref` with git.
 *
 * A repository with no commit has an empty base, so its first commit passes. Any other git
 * failure returns an `Error` whose message is `<ref>: <first line of the git message>`.
 * The `./` of `git show` makes the path relative to the project directory, the same as the
 * output of `ls-tree`, for a project below the root of its git repository. No shell runs.
 */
export function readBase(root: string, ref: string): Files | Error {
  const git = (...args: string[]): string =>
    execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  try {
    if (ref === "HEAD" && git("rev-list", "-n", "1", "--all").trim() === "") return {};
    const files: Files = {};
    for (const file of git("ls-tree", "-r", "--name-only", ref, "--", "openspec/specs").split("\n")) {
      if (SPEC_PATH.test(file)) files[file] = git("show", `${ref}:./${file}`);
    }
    return files;
  } catch (error) {
    return new Error(`${ref}: ${(error as Error).message.split("\n")[0]}`);
  }
}
