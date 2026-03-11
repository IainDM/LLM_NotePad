import { readFile, writeFile, mkdir, readdir, rename, copyFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import type { DatasetJournal, ActiveConfig, JournalEntry } from "./types.js";

const STORAGE_DIR = join(homedir(), ".dataset-journal");
const JOURNALS_DIR = join(STORAGE_DIR, "journals");
const ARCHIVE_DIR = join(JOURNALS_DIR, "_archive");
const TEMPLATES_DIR = join(STORAGE_DIR, "templates");
const ACTIVE_FILE = join(STORAGE_DIR, "active.json");

export async function ensureStorageDirs(): Promise<void> {
  await mkdir(JOURNALS_DIR, { recursive: true });
  await mkdir(ARCHIVE_DIR, { recursive: true });
  await mkdir(TEMPLATES_DIR, { recursive: true });
}

export async function getActiveJournalName(): Promise<string> {
  await ensureStorageDirs();
  try {
    const raw = await readFile(ACTIVE_FILE, "utf-8");
    const config: ActiveConfig = JSON.parse(raw);
    return config.name;
  } catch {
    return "default";
  }
}

export async function setActiveJournal(name: string): Promise<void> {
  await ensureStorageDirs();
  const config: ActiveConfig = { name };
  await writeFile(ACTIVE_FILE, JSON.stringify(config, null, 2));
}

export async function loadJournal(name: string): Promise<DatasetJournal> {
  await ensureStorageDirs();
  const filePath = join(JOURNALS_DIR, `${name}.json`);

  if (!existsSync(filePath)) {
    const journal: DatasetJournal = {
      name,
      description: "",
      created: new Date().toISOString(),
      entries: [],
    };
    await saveJournal(journal);
    return journal;
  }

  try {
    const raw = await readFile(filePath, "utf-8");
    return JSON.parse(raw) as DatasetJournal;
  } catch {
    // Corrupted file — back up and create fresh
    const backupPath = join(JOURNALS_DIR, `${name}.backup-${Date.now()}.json`);
    await copyFile(filePath, backupPath);
    const journal: DatasetJournal = {
      name,
      description: "",
      created: new Date().toISOString(),
      entries: [],
    };
    await saveJournal(journal);
    return journal;
  }
}

export async function saveJournal(journal: DatasetJournal): Promise<void> {
  await ensureStorageDirs();
  const filePath = join(JOURNALS_DIR, `${journal.name}.json`);
  await writeFile(filePath, JSON.stringify(journal, null, 2));
}

export async function loadActiveJournal(): Promise<DatasetJournal> {
  const name = await getActiveJournalName();
  return loadJournal(name);
}

export async function listJournals(): Promise<string[]> {
  await ensureStorageDirs();
  try {
    const files = await readdir(JOURNALS_DIR);
    return files
      .filter((f) => f.endsWith(".json") && !f.includes(".backup-"))
      .map((f) => f.replace(".json", ""));
  } catch {
    return [];
  }
}

export async function listArchivedJournals(): Promise<string[]> {
  await ensureStorageDirs();
  try {
    const files = await readdir(ARCHIVE_DIR);
    return files
      .filter((f) => f.endsWith(".json"))
      .map((f) => f.replace(".json", ""));
  } catch {
    return [];
  }
}

export async function archiveJournal(name: string): Promise<void> {
  await ensureStorageDirs();
  const src = join(JOURNALS_DIR, `${name}.json`);
  const dest = join(ARCHIVE_DIR, `${name}.json`);

  if (!existsSync(src)) {
    throw new Error(`Journal "${name}" not found — call journal_dataset list to see available journals`);
  }

  await rename(src, dest);

  // If this was the active journal, clear active
  const activeName = await getActiveJournalName();
  if (activeName === name) {
    await writeFile(ACTIVE_FILE, JSON.stringify({ name: "default" }, null, 2));
  }
}

export async function loadTemplate(name: string): Promise<JournalEntry[]> {
  const filePath = join(TEMPLATES_DIR, `${name}.json`);

  if (!existsSync(filePath)) {
    throw new Error(`Template "${name}" not found in ${TEMPLATES_DIR}`);
  }

  const raw = await readFile(filePath, "utf-8");
  const template = JSON.parse(raw) as DatasetJournal;
  return template.entries || [];
}

export async function journalExists(name: string): Promise<boolean> {
  await ensureStorageDirs();
  return existsSync(join(JOURNALS_DIR, `${name}.json`));
}

export function getNextId(journal: DatasetJournal): string {
  if (journal.entries.length === 0) return "e1";

  let maxNum = 0;
  for (const entry of journal.entries) {
    const match = entry.id.match(/^[et](\d+)$/);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  }
  return `e${maxNum + 1}`;
}
