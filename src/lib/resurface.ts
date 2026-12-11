import { DAY } from './time';
import type { Note, Resurface, ReviewAction } from './types';

/**
 * Waits between resurfacings, in days. Each "Still useful" moves a note one
 * step along, so notes you keep valuing come back less and less often —
 * the same idea as spaced repetition, applied to ideas instead of flashcards.
 */
export const RESURFACE_INTERVALS_DAYS = [1, 3, 7, 16, 35, 90] as const;

export function intervalFor(stage: number): number {
  const i = Math.min(Math.max(stage, 0), RESURFACE_INTERVALS_DAYS.length - 1);
  return RESURFACE_INTERVALS_DAYS[i] * DAY;
}

export function startResurface(now: number): Resurface {
  return { stage: 0, nextAt: now + intervalFor(0) };
}

export function isDue(note: Note, now: number): boolean {
  return (
    note.resurface !== null &&
    !note.archived &&
    note.trashedAt === null &&
    note.resurface.nextAt <= now
  );
}

export function dueNotes(notes: Note[], now: number): Note[] {
  return notes.filter((n) => isDue(n, now)).sort((a, b) => a.resurface!.nextAt - b.resurface!.nextAt);
}

/** Apply the user's answer to a resurfaced note. */
export function applyReview(note: Note, action: ReviewAction, now: number): Note {
  switch (action) {
    case 'keep': {
      const stage = (note.resurface?.stage ?? -1) + 1;
      return { ...note, resurface: { stage, nextAt: now + intervalFor(stage) } };
    }
    case 'snooze':
      return {
        ...note,
        resurface: { stage: note.resurface?.stage ?? 0, nextAt: now + DAY },
      };
    case 'done':
      return { ...note, archived: true, resurface: null, updatedAt: now };
    case 'stop':
      return { ...note, resurface: null };
  }
}
