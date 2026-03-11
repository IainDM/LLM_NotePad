export const VALID_SECTIONS = [
  "overview",
  "source",
  "assumption",
  "validation",
  "correction",
  "limitation",
  "todo",
  "decision",
] as const;

export type Section = (typeof VALID_SECTIONS)[number];

export interface JournalEntry {
  id: string;
  section: string;
  what: string;
  why: string;
  created: string;
  updated: string;
  superseded_by?: string;
  tags?: string[];
  archived?: boolean;
}

export interface DatasetJournal {
  name: string;
  description: string;
  created: string;
  entries: JournalEntry[];
}

export interface ActiveConfig {
  name: string;
}
