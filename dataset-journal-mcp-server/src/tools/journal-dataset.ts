import {
  loadJournal,
  saveJournal,
  setActiveJournal,
  getActiveJournalName,
  listJournals,
  listArchivedJournals,
  archiveJournal,
  journalExists,
  loadTemplate,
} from "../storage.js";
import type { DatasetJournal, JournalEntry } from "../types.js";

interface DatasetParams {
  action: string;
  name?: string;
  description?: string;
  template?: string;
}

export async function journalDataset(params: DatasetParams): Promise<string> {
  switch (params.action) {
    case "list":
      return handleList();
    case "create":
      return handleCreate(params);
    case "switch":
      return handleSwitch(params);
    case "archive":
      return handleArchive(params);
    default:
      return `Unknown action "${params.action}". Valid actions: list, create, switch, archive`;
  }
}

async function handleList(): Promise<string> {
  const activeName = await getActiveJournalName();
  const journals = await listJournals();
  const archived = await listArchivedJournals();

  if (journals.length === 0 && archived.length === 0) {
    return "No journals found. Use journal_dataset create to start one.";
  }

  const lines: string[] = [];

  if (journals.length > 0) {
    lines.push("Journals:");
    for (const name of journals) {
      const journal = await loadJournal(name);
      const marker = name === activeName ? " ← active" : "";
      const desc = journal.description ? `: ${journal.description}` : "";
      lines.push(`  ${name}${desc} (${journal.entries.length} entries)${marker}`);
    }
  }

  if (archived.length > 0) {
    lines.push("Archived:");
    for (const name of archived) {
      lines.push(`  ${name}`);
    }
  }

  return lines.join("\n");
}

async function handleCreate(params: DatasetParams): Promise<string> {
  if (!params.name) {
    return `"name" is required for create — e.g., "nigeria-ccg"`;
  }

  if (!params.description) {
    return `"description" is required for create — one-line summary of the dataset`;
  }

  if (await journalExists(params.name)) {
    return `Journal "${params.name}" already exists. Use journal_dataset switch to resume it.`;
  }

  const now = new Date().toISOString();
  const journal: DatasetJournal = {
    name: params.name,
    description: params.description,
    created: now,
    entries: [],
  };

  // Copy template entries if specified
  if (params.template) {
    try {
      const templateEntries = await loadTemplate(params.template);
      journal.entries = templateEntries.map((e, i) => ({
        ...e,
        id: `e${i + 1}`,
        created: e.created || now,
        updated: e.updated || now,
      }));
    } catch (err) {
      return `Failed to load template: ${err instanceof Error ? err.message : String(err)}`;
    }
  }

  await saveJournal(journal);
  await setActiveJournal(params.name);

  const templateNote = params.template
    ? ` (seeded with ${journal.entries.length} entries from template "${params.template}")`
    : "";
  return `Created and switched to "${params.name}"${templateNote}`;
}

async function handleSwitch(params: DatasetParams): Promise<string> {
  if (!params.name) {
    return `"name" is required for switch`;
  }

  if (!(await journalExists(params.name))) {
    const available = await listJournals();
    return `Journal "${params.name}" not found. Available: ${available.length > 0 ? available.join(", ") : "none — use create first"}`;
  }

  await setActiveJournal(params.name);
  const journal = await loadJournal(params.name);
  return `Switched to "${params.name}" (${journal.entries.length} entries)`;
}

async function handleArchive(params: DatasetParams): Promise<string> {
  if (!params.name) {
    return `"name" is required for archive`;
  }

  try {
    await archiveJournal(params.name);
    return `Archived "${params.name}"`;
  } catch (err) {
    return err instanceof Error ? err.message : String(err);
  }
}
