/**
 * Library of the `spec-ids` tool: it parses identifier headings and the ledger, runs the
 * identifier rules, and holds the logic of each command. Each module is a pure function of
 * its inputs, except `repo.ts`, so a caller can run the tool on in-memory file maps.
 *
 * The main entry exports every library module and no command-line code.
 */
export * from "./ids.ts";
export * from "./markdown.ts";
export * from "./spec.ts";
export * from "./ledger.ts";
export * from "./ledger-edit.ts";
export * from "./rules.ts";
export * from "./repo.ts";
export * from "./commands/types.ts";
export * from "./commands/check.ts";
export * from "./commands/init.ts";
export * from "./commands/new.ts";
export * from "./commands/prefix-add.ts";
export * from "./commands/retire.ts";
export * from "./commands/show.ts";
export * from "./commands/sync.ts";
