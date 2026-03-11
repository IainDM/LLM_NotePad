#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import * as z from "zod/v4";
import { VALID_SECTIONS } from "./types.js";
import { journalRead } from "./tools/journal-read.js";
import { journalWrite } from "./tools/journal-write.js";
import { journalUpdate } from "./tools/journal-update.js";
import { journalRemove } from "./tools/journal-remove.js";
import { journalDataset } from "./tools/journal-dataset.js";

const server = new McpServer({
  name: "dataset-journal",
  version: "1.0.0",
});

// journal_read
server.registerTool("journal_read", {
  description:
    "Read the journal for the current dataset. Call this at the start of every session to reload what's been built, what data sources were used, what's been validated, and what's known to be wrong. Returns compact two-line-per-entry format (what/why) optimised for fast context loading.",
  inputSchema: {
    section: z
      .enum(VALID_SECTIONS)
      .optional()
      .describe("Filter to a specific section"),
    tag: z
      .string()
      .optional()
      .describe("Filter to entries with a specific tag"),
    include_superseded: z
      .boolean()
      .optional()
      .default(false)
      .describe("Whether to include entries that have been replaced"),
  },
  annotations: {
    readOnlyHint: true,
  },
}, async (params) => {
  const text = await journalRead({
    section: params.section,
    tag: params.tag,
    include_superseded: params.include_superseded,
  });
  return { content: [{ type: "text", text }] };
});

// journal_write
server.registerTool("journal_write", {
  description:
    "Record a finding, decision, data source, correction, or known limitation in the dataset journal. Every entry requires two fields: `what` (the fact — what changed or was found) and `why` (the reasoning — what evidence, what motivated it). Use this the moment you discover something — don't wait. If correcting an earlier entry, use `supersedes` to link them.",
  inputSchema: {
    section: z
      .enum(VALID_SECTIONS)
      .describe("README section for this entry"),
    what: z
      .string()
      .describe(
        "What changed / was found / was decided. Terse, specific, includes key numbers.",
      ),
    why: z
      .string()
      .describe(
        "Why — evidence, motivation, what breaks if wrong. Also terse, but substantive.",
      ),
    tags: z
      .array(z.string())
      .optional()
      .describe("Freeform tags for cross-referencing"),
    supersedes: z
      .string()
      .optional()
      .describe(
        "ID of a previous entry this replaces. The old entry is kept but marked as superseded.",
      ),
  },
  annotations: {
    readOnlyHint: false,
    idempotentHint: false,
  },
}, async (params) => {
  const text = await journalWrite({
    section: params.section,
    what: params.what,
    why: params.why,
    tags: params.tags,
    supersedes: params.supersedes,
  });
  return { content: [{ type: "text", text }] };
});

// journal_update
server.registerTool("journal_update", {
  description:
    "Modify an existing entry in place (for typos, clarifications — not for substantive changes, which should use `supersedes` on a new entry via journal_write).",
  inputSchema: {
    id: z.string().describe("Entry ID (e.g., e1, e2)"),
    what: z.string().optional().describe("New what text"),
    why: z.string().optional().describe("New why text"),
    section: z
      .enum(VALID_SECTIONS)
      .optional()
      .describe("Move to a different section"),
    tags: z.array(z.string()).optional().describe("Replace tags"),
  },
  annotations: {
    readOnlyHint: false,
    idempotentHint: true,
  },
}, async (params) => {
  const text = await journalUpdate({
    id: params.id,
    what: params.what,
    why: params.why,
    section: params.section,
    tags: params.tags,
  });
  return { content: [{ type: "text", text }] };
});

// journal_remove
server.registerTool("journal_remove", {
  description:
    "Soft-delete an entry (marks as archived, doesn't destroy). Use for entries that are no longer relevant.",
  inputSchema: {
    id: z.string().describe("Entry ID to archive"),
  },
  annotations: {
    readOnlyHint: false,
    destructiveHint: true,
  },
}, async (params) => {
  const text = await journalRemove({ id: params.id });
  return { content: [{ type: "text", text }] };
});

// journal_dataset
server.registerTool("journal_dataset", {
  description:
    "Manage dataset journals. Each dataset you build should have its own journal. Call `list` to see existing journals, `create` to start a new one, `switch` to resume work on an existing dataset, or `archive` to shelve one you're done with.",
  inputSchema: {
    action: z
      .enum(["list", "create", "switch", "archive"])
      .describe("Action to perform"),
    name: z
      .string()
      .optional()
      .describe(
        'Dataset identifier (required for create, switch, archive), e.g., "nigeria-ccg"',
      ),
    description: z
      .string()
      .optional()
      .describe("One-line description of the dataset (required for create)"),
    template: z
      .string()
      .optional()
      .describe(
        "Template name to seed entries from (optional, for create only)",
      ),
  },
  annotations: {
    readOnlyHint: false,
  },
}, async (params) => {
  const text = await journalDataset({
    action: params.action,
    name: params.name,
    description: params.description,
    template: params.template,
  });
  return { content: [{ type: "text", text }] };
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Dataset Journal MCP Server running on stdio");
}

main().catch((error) => {
  console.error("Server error:", error);
  process.exit(1);
});
