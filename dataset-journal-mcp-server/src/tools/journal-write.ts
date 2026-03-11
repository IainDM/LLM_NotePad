import { loadActiveJournal, saveJournal, getNextId } from "../storage.js";
import { VALID_SECTIONS } from "../types.js";
import type { JournalEntry } from "../types.js";

interface WriteParams {
  section: string;
  what: string;
  why: string;
  tags?: string[];
  supersedes?: string;
}

export async function journalWrite(params: WriteParams): Promise<string> {
  if (!VALID_SECTIONS.includes(params.section as any)) {
    return `Invalid section "${params.section}". Valid sections: ${VALID_SECTIONS.join(", ")}`;
  }

  if (!params.what || params.what.trim() === "") {
    return `"what" is required — what changed, what was found, what was decided?`;
  }

  if (!params.why || params.why.trim() === "") {
    return `"why" is required — what evidence, what motivated it, what breaks if wrong?`;
  }

  const journal = await loadActiveJournal();
  const now = new Date().toISOString();
  const id = getNextId(journal);

  // Handle supersedes
  if (params.supersedes) {
    const oldEntry = journal.entries.find((e) => e.id === params.supersedes);
    if (!oldEntry) {
      return `Entry ${params.supersedes} not found — call journal_read to see current entries`;
    }
    if (oldEntry.archived) {
      return `Entry ${params.supersedes} is archived and cannot be superseded`;
    }
    oldEntry.superseded_by = id;
  }

  const entry: JournalEntry = {
    id,
    section: params.section,
    what: params.what.trim(),
    why: params.why.trim(),
    created: now,
    updated: now,
  };

  if (params.tags && params.tags.length > 0) {
    entry.tags = params.tags;
  }

  journal.entries.push(entry);
  await saveJournal(journal);

  const supersededNote = params.supersedes ? ` (supersedes ${params.supersedes})` : "";
  return `Recorded ${id} in ${params.section}${supersededNote}`;
}
