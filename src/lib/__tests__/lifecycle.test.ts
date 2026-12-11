import { describe, expect, it } from '@jest/globals';
import { sweep, TRASH_RETENTION_MS } from '../lifespan';
import { createNote, fromBackup, matchesQuery, mergeNotes, sortForList, toBackup } from '../notes';
import { applyReview, dueNotes, intervalFor, isDue } from '../resurface';
import { DAY, formatRemaining } from '../time';

const T0 = 1_700_000_000_000;

describe('resurfacing', () => {
  it('schedules a new note to come back after a day', () => {
    const n = createNote({ body: 'idea' }, T0);
    expect(n.resurface).toEqual({ stage: 0, nextAt: T0 + DAY });
    expect(isDue(n, T0 + DAY - 1)).toBe(false);
    expect(isDue(n, T0 + DAY)).toBe(true);
  });

  it('can opt out of resurfacing', () => {
    expect(createNote({ resurface: false }, T0).resurface).toBeNull();
  });

  it('spaces out each "keep" further', () => {
    let n = createNote({ body: 'idea' }, T0);
    const now = T0 + DAY;
    n = applyReview(n, 'keep', now);
    expect(n.resurface).toEqual({ stage: 1, nextAt: now + 3 * DAY });
    n = applyReview(n, 'keep', now);
    expect(n.resurface!.nextAt).toBe(now + 7 * DAY);
    expect(intervalFor(99)).toBe(90 * DAY);
  });

  it('snooze waits a day without advancing; done archives; stop unschedules', () => {
    const n = createNote({ body: 'x' }, T0);
    const now = T0 + 2 * DAY;
    expect(applyReview(n, 'snooze', now).resurface).toEqual({ stage: 0, nextAt: now + DAY });
    const done = applyReview(n, 'done', now);
    expect(done.archived).toBe(true);
    expect(done.resurface).toBeNull();
    expect(applyReview(n, 'stop', now).resurface).toBeNull();
  });

  it('never resurfaces archived or trashed notes, and lists oldest due first', () => {
    const a = createNote({ body: 'a' }, T0 + 1000);
    const b = createNote({ body: 'b' }, T0);
    const c = { ...createNote({ body: 'c' }, T0), archived: true };
    const d = { ...createNote({ body: 'd' }, T0), trashedAt: T0 };
    expect(dueNotes([a, b, c, d], T0 + 2 * DAY).map((n) => n.body)).toEqual(['b', 'a']);
  });
});

describe('self-destructing notes', () => {
  it('moves expired notes to trash and unpins them', () => {
    const keep = createNote({ body: 'keep' }, T0);
    const temp = createNote({ body: 'parking B3', expiresAt: T0 + DAY, pinned: true }, T0);
    const before = [keep, temp];
    expect(sweep(before, T0 + DAY - 1)).toBe(before);
    const after = sweep(before, T0 + DAY);
    expect(after[0]).toBe(keep);
    expect(after[1]).toMatchObject({ trashedAt: T0 + DAY, pinned: false });
  });

  it('deletes notes that have sat in trash past retention', () => {
    const old = { ...createNote({ body: 'old' }, T0), trashedAt: T0 };
    expect(sweep([old], T0 + TRASH_RETENTION_MS - 1)).toHaveLength(1);
    expect(sweep([old], T0 + TRASH_RETENTION_MS)).toHaveLength(0);
  });

  it('formats time remaining', () => {
    expect(formatRemaining(3 * DAY + 5)).toBe('3d left');
    expect(formatRemaining(2 * 60 * 60 * 1000)).toBe('2h left');
    expect(formatRemaining(10)).toBe('1m left');
    expect(formatRemaining(0)).toBe('expired');
  });
});

describe('list, search and backup', () => {
  it('searches every word across title and body', () => {
    const n = createNote({ title: 'Trip', body: 'Book hotel in Lisbon' }, T0);
    expect(matchesQuery(n, 'lisbon trip')).toBe(true);
    expect(matchesQuery(n, 'lisbon porto')).toBe(false);
    expect(matchesQuery(n, '  ')).toBe(true);
  });

  it('sorts pinned first, then newest edit', () => {
    const a = { ...createNote({ body: 'a' }, T0), updatedAt: 3 };
    const b = { ...createNote({ body: 'b' }, T0), updatedAt: 5 };
    const c = { ...createNote({ body: 'c', pinned: true }, T0), updatedAt: 1 };
    expect(sortForList([a, b, c]).map((n) => n.body)).toEqual(['c', 'b', 'a']);
  });

  it('round-trips a backup and merges by id', () => {
    const a = createNote({ body: 'a' }, T0);
    const b = createNote({ body: 'b' }, T0 + 1);
    const restored = fromBackup(JSON.stringify(toBackup([a, b], T0)));
    expect(restored).toEqual([a, b]);
    const edited = { ...a, body: 'a2' };
    expect(mergeNotes([a], [edited, b]).map((n) => n.body)).toEqual(['a2', 'b']);
  });

  it('rejects files that are not backups', () => {
    expect(() => fromBackup('nope')).toThrow('not valid JSON');
    expect(() => fromBackup('{"notes":[]}')).toThrow('not a Note-Ability backup');
  });
});
