// Copyright 2026 Always August, LLC.

// Resolve the organization issue field that holds an OpenSpec change name.
// The value comes from the project configuration or the command-line override.

import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { parseDocument } from "yaml";
import { LinkError } from "./issue-field.ts";

/** The top-level configuration key that supplies the issue field ID. */
export const FIELD_KEY = "x-github-issue-field";

/** Matches the decimal form of a positive integer, without a sign or leading zero. */
const POSITIVE_INTEGER = /^[1-9][0-9]*$/;
/** Error used when no config.yaml exists in the project folder or above it. */
const MISSING = `no issue field ID: set ${FIELD_KEY} in openspec/config.yaml or pass --field-id`;

/**
 * Resolve the issue field ID for a project.
 *
 * An explicit option wins and is validated without reading the file system.
 * Otherwise the nearest openspec/config.yaml at root or above supplies the
 * value. The returned number is a positive safe integer. A missing or invalid
 * value throws LinkError; an unreadable existing file throws its I/O error.
 */
export async function resolveFieldId(root: string, option: string | undefined): Promise<number> {
  if (option !== undefined) {
    if (!POSITIVE_INTEGER.test(option) || !Number.isSafeInteger(Number(option))) {
      throw new LinkError(`invalid --field-id "${option}": use a positive integer`);
    }
    return Number(option);
  }

  let directory = resolve(root);
  while (true) {
    const path = join(directory, "openspec", "config.yaml");
    let text: string;
    try {
      text = await readFile(path, "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
        throw error;
      }
      const parent = dirname(directory);
      if (parent === directory) {
        throw new LinkError(MISSING);
      }
      directory = parent;
      continue;
    }

    const document = parseDocument(text);
    if (document.errors.length > 0) {
      throw new LinkError(`${path} is not valid YAML: ${document.errors[0]?.message}`);
    }
    if (!document.has(FIELD_KEY)) {
      throw new LinkError(
        `no issue field ID: set ${FIELD_KEY} in ${path} or pass --field-id`,
      );
    }

    const value: unknown = document.get(FIELD_KEY);
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0) {
      throw new LinkError(
        `${path}: ${FIELD_KEY} must be a positive integer, got ${JSON.stringify(value)}`,
      );
    }
    return value;
  }
}
