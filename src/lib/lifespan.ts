import { DAY, HOUR } from './time';
import type { Note } from './types';

/** How long a self-destructing note lives. */
export const LIFESPANS = [
  { label: '1 hour', ms: HOUR },
  { label: '1 day', ms: DAY },
  { label: '3 days', ms: 3 * DAY },
  { label: '1 week', ms: 7 * DAY },
  { label: '1 month', ms: 30 * DAY },
] as const;

/** Notes stay in Trash this long before they are deleted for good. */
export const TRASH_RETENTION_MS = 30 * DAY;

export function isExpired(note: Note, now: number): boolean {
  return note.expiresAt !== null && note.expiresAt <= now;
}

/**
 * Move expired notes to Trash and drop notes that have been in Trash
 * longer than the retention period. Returns the same array when nothing
 * changed, so callers can skip a save.
 */
export function sweep(notes: Note[], now: number): Note[] {
  let changed = false;
  const out: Note[] = [];
  for (const n of notes) {
    if (n.trashedAt !== null && now - n.trashedAt >= TRASH_RETENTION_MS) {
      changed = true;
      continue;
    }
    if (n.trashedAt === null && isExpired(n, now)) {
      changed = true;
      out.push({ ...n, trashedAt: now, pinned: false });
      continue;
    }
    out.push(n);
  }
  return changed ? out : notes;
}
