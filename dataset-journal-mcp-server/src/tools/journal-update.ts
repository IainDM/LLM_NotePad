import { loadActiveJournal, saveJournal } from "../storage.js";
import { VALID_SECTIONS } from "../types.js";

interface UpdateParams {
  id: string;
  what?: string;
  why?: string;
  section?: string;
  tags?: string[];
}

export async function journalUpdate(params: UpdateParams): Promise<string> {
  const journal = await loadActiveJournal();
  const entry = journal.entries.find((e) => e.id === params.id);

  if (!entry) {
    return `Entry ${params.id} not found — call journal_read to see current entries`;
  }

  if (entry.archived) {
    return `Entry ${params.id} is archived — cannot update`;
  }

  if (params.section) {
    if (!VALID_SECTIONS.includes(params.section as any)) {
      return `Invalid section "${params.section}". Valid sections: ${VALID_SECTIONS.join(", ")}`;
    }
    entry.section = params.section;
  }

  if (params.what !== undefined) {
    entry.what = params.what.trim();
  }

  if (params.why !== undefined) {
    entry.why = params.why.trim();
  }

  if (params.tags !== undefined) {
    entry.tags = params.tags.length > 0 ? params.tags : undefined;
  }

  entry.updated = new Date().toISOString();
  await saveJournal(journal);

  const tags = entry.tags && entry.tags.length > 0 ? ` [${entry.tags.join(", ")}]` : "";
  return `Updated ${entry.id}\n[${entry.id}] (${entry.section}) ${entry.what}${tags}\n  → ${entry.why}`;
}
