import { startResurface } from './resurface';
import type { Note } from './types';

export function newId(now: number = Date.now()): string {
  return `${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createNote(
  fields: Partial<Pick<Note, 'title' | 'body' | 'expiresAt' | 'pinned'>> & { resurface?: boolean },
  now: number = Date.now(),
): Note {
  return {
    id: newId(now),
    title: fields.title ?? '',
    body: fields.body ?? '',
    createdAt: now,
    updatedAt: now,
    pinned: fields.pinned ?? false,
    archived: false,
    expiresAt: fields.expiresAt ?? null,
    resurface: fields.resurface === false ? null : startResurface(now),
    trashedAt: null,
  };
}

export function isEmpty(note: Note): boolean {
  return note.title.trim() === '' && note.body.trim() === '';
}

export type Filter = 'all' | 'upcoming' | 'expiring' | 'archive' | 'trash';

/** Text search over title and body; every word must appear. */
export function matchesQuery(note: Note, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const hay = `${note.title}\n${note.body}`.toLowerCase();
  return words.every((w) => hay.includes(w));
}

/** Pinned first, then most recently edited. */
export function sortForList(notes: Note[]): Note[] {
  return [...notes].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
}

export type Backup = { app: 'note-ability'; version: 1; exportedAt: string; notes: Note[] };

export function toBackup(notes: Note[], now: number = Date.now()): Backup {
  return { app: 'note-ability', version: 1, exportedAt: new Date(now).toISOString(), notes };
}

/** Validate and read a backup; throws with a readable message on bad input. */
export function fromBackup(json: string): Note[] {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error('That is not valid JSON.');
  }
  const b = data as Partial<Backup>;
  if (!b || b.app !== 'note-ability' || !Array.isArray(b.notes)) {
    throw new Error('That is not a Note-Ability backup.');
  }
  return b.notes.filter(
    (n): n is Note => !!n && typeof n.id === 'string' && typeof n.body === 'string' && typeof n.title === 'string',
  );
}

/** Add backup notes, replacing any note with the same id. */
export function mergeNotes(current: Note[], incoming: Note[]): Note[] {
  const byId = new Map(current.map((n) => [n.id, n]));
  for (const n of incoming) byId.set(n.id, n);
  return [...byId.values()];
}
