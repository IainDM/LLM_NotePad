import { loadActiveJournal, saveJournal } from "../storage.js";

interface RemoveParams {
  id: string;
}

export async function journalRemove(params: RemoveParams): Promise<string> {
  const journal = await loadActiveJournal();
  const entry = journal.entries.find((e) => e.id === params.id);

  if (!entry) {
    return `Entry ${params.id} not found — call journal_read to see current entries`;
  }

  if (entry.archived) {
    return `Entry ${params.id} is already archived`;
  }

  entry.archived = true;
  entry.updated = new Date().toISOString();
  await saveJournal(journal);

  return `Archived ${params.id} (${entry.section}: ${entry.what})`;
}
