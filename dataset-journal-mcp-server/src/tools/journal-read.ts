import { loadActiveJournal } from "../storage.js";
import type { JournalEntry } from "../types.js";

interface ReadParams {
  section?: string;
  tag?: string;
  include_superseded?: boolean;
}

function formatEntry(entry: JournalEntry): string {
  const tags = entry.tags && entry.tags.length > 0 ? ` [${entry.tags.join(", ")}]` : "";
  const supersededBy = entry.superseded_by ? ` (superseded by ${entry.superseded_by})` : "";
  return `[${entry.id}] (${entry.section}) ${entry.what}${tags}${supersededBy}\n  → ${entry.why}`;
}

export async function journalRead(params: ReadParams): Promise<string> {
  const journal = await loadActiveJournal();

  if (journal.entries.length === 0) {
    return `Journal "${journal.name}" is empty. Use journal_write to add entries.`;
  }

  let entries = journal.entries.filter((e) => !e.archived);

  if (!params.include_superseded) {
    entries = entries.filter((e) => !e.superseded_by);
  }

  if (params.section) {
    entries = entries.filter((e) => e.section === params.section);
  }

  if (params.tag) {
    entries = entries.filter((e) => e.tags?.includes(params.tag!));
  }

  if (entries.length === 0) {
    const filters = [];
    if (params.section) filters.push(`section=${params.section}`);
    if (params.tag) filters.push(`tag=${params.tag}`);
    return `No entries found${filters.length > 0 ? ` matching ${filters.join(", ")}` : ""}. Journal "${journal.name}" has ${journal.entries.length} total entries.`;
  }

  const header = `${journal.name}: ${journal.description || "(no description)"}`;
  const body = entries.map(formatEntry).join("\n");
  return `${header}\n${entries.length} entries\n\n${body}`;
}
