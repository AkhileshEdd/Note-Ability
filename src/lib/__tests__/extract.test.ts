import { describe, expect, it } from '@jest/globals';
import {
  backlinks,
  detectDates,
  detectSmartActions,
  displayTitle,
  extractLinks,
  findByTitle,
  parseChecklist,
  toggleChecklistLine,
} from '../extract';
import { createNote } from '../notes';

// Thursday 11 Dec 2025, 10:00 local time.
const NOW = new Date(2025, 11, 11, 10, 0, 0);

function only(text: string) {
  const found = detectDates(text, NOW);
  expect(found).toHaveLength(1);
  return found[0];
}

describe('detectDates', () => {
  it('reads today / tomorrow / tonight', () => {
    expect(only('do it today').date).toEqual(new Date(2025, 11, 11, 9, 0));
    expect(only('dentist tomorrow').date).toEqual(new Date(2025, 11, 12, 9, 0));
    expect(only('movie tonight').date).toEqual(new Date(2025, 11, 11, 20, 0));
  });

  it('attaches a following time', () => {
    const d = only('call mum tomorrow at 3:30pm please');
    expect(d.date).toEqual(new Date(2025, 11, 12, 15, 30));
    expect(d.text).toBe('tomorrow at 3:30pm');
    expect(only('standup friday 09:15').date).toEqual(new Date(2025, 11, 12, 9, 15));
  });

  it('does not treat a lone number after a date as a time', () => {
    expect(only('tomorrow 3 apples').date).toEqual(new Date(2025, 11, 12, 9, 0));
  });

  it('resolves weekdays to the coming one', () => {
    expect(only('monday').date).toEqual(new Date(2025, 11, 15, 9, 0));
    // Today is Thursday and its default 09:00 has passed, so it means next week.
    expect(only('thursday').date).toEqual(new Date(2025, 11, 18, 9, 0));
    expect(only('friday').date).toEqual(new Date(2025, 11, 12, 9, 0));
    expect(only('next thursday').date).toEqual(new Date(2025, 11, 18, 9, 0));
  });

  it('moves a weekday that has already passed today to next week', () => {
    // NOW is Thursday 10:00, so "thursday 9am" has gone but "thursday 4pm" has not.
    expect(only('thursday at 9am').date).toEqual(new Date(2025, 11, 18, 9, 0));
    expect(only('thursday at 4pm').date).toEqual(new Date(2025, 11, 11, 16, 0));
  });

  it('handles "in N days/weeks"', () => {
    expect(only('in 3 days').date).toEqual(new Date(2025, 11, 14, 9, 0));
    expect(only('in 2 weeks').date).toEqual(new Date(2025, 11, 25, 9, 0));
  });

  it('handles month names and rolls past dates into next year', () => {
    expect(only('party Dec 24th').date).toEqual(new Date(2025, 11, 24, 9, 0));
    expect(only('25 december').date).toEqual(new Date(2025, 11, 25, 9, 0));
    expect(only('taxes jan 31').date).toEqual(new Date(2026, 0, 31, 9, 0));
    expect(only('back on Mar 3').date).toEqual(new Date(2026, 2, 3, 9, 0));
    expect(detectDates('feb 30', NOW)).toHaveLength(0);
  });

  it('reads bare times as today, or tomorrow when passed', () => {
    expect(only('gym at 6pm').date).toEqual(new Date(2025, 11, 11, 18, 0));
    expect(only('gym at 7:00').date).toEqual(new Date(2025, 11, 12, 7, 0));
    expect(detectDates('platform at 5', NOW)).toHaveLength(0);
  });

  it('ignores words that only look like dates', () => {
    expect(detectDates('I may go, the sun is out', NOW)).toHaveLength(0);
  });
});

describe('detectSmartActions', () => {
  it('finds links, emails and phone numbers without overlap', () => {
    const text =
      'See https://example.com/a?b=1. Mail ana@example.org or call +1 (555) 123-4567. Docs at www.site.io';
    const actions = detectSmartActions(text, NOW);
    expect(actions).toEqual([
      { kind: 'link', label: 'example.com/a?b=1', url: 'https://example.com/a?b=1' },
      { kind: 'link', label: 'site.io', url: 'https://www.site.io' },
      { kind: 'email', label: 'ana@example.org', address: 'ana@example.org' },
      { kind: 'phone', label: '+1 (555) 123-4567', tel: '+15551234567' },
    ]);
  });

  it('does not turn times or ISO dates into phone numbers', () => {
    const actions = detectSmartActions('meeting 2025-12-20 from 10:30 to 11:45', NOW);
    expect(actions.filter((a) => a.kind === 'phone')).toHaveLength(0);
  });

  it('only offers upcoming dates', () => {
    const actions = detectSmartActions('was at 9:00am, next is tomorrow', NOW);
    const dates = actions.filter((a) => a.kind === 'date');
    // "at 9:00am" has passed today so it means tomorrow 09:00, same as "tomorrow".
    expect(dates).toHaveLength(1);
  });
});

describe('checklists', () => {
  const body = 'Groceries\n- [ ] milk\n- [x] eggs\n* [ ] bread\nnot - [ ] this';

  it('parses items', () => {
    expect(parseChecklist(body)).toEqual([
      { line: 1, text: 'milk', done: false },
      { line: 2, text: 'eggs', done: true },
      { line: 3, text: 'bread', done: false },
    ]);
  });

  it('toggles a line and leaves others alone', () => {
    const next = toggleChecklistLine(body, 1);
    expect(next.split('\n')[1]).toBe('- [x] milk');
    expect(toggleChecklistLine(next, 1)).toBe(body);
    expect(toggleChecklistLine(body, 0)).toBe(body);
  });
});

describe('titles and links', () => {
  it('derives a title from the first meaningful line', () => {
    expect(displayTitle({ title: '  ', body: '\n\n# Big idea\nmore' })).toBe('Big idea');
    expect(displayTitle({ title: '', body: '- [ ] buy milk' })).toBe('buy milk');
    expect(displayTitle({ title: '', body: '' })).toBe('Untitled');
    expect(displayTitle({ title: 'Mine', body: 'x' })).toBe('Mine');
  });

  it('extracts unique [[links]]', () => {
    expect(extractLinks('see [[Project X]] and [[project x]] and [[ Ideas ]] [[]]')).toEqual([
      'Project X',
      'Ideas',
    ]);
  });

  it('finds backlinks by title, case-insensitively, skipping trash', () => {
    const target = createNote({ title: 'Project X' }, 1);
    const a = createNote({ body: 'about [[project x]]' }, 2);
    const b = createNote({ body: 'nothing here' }, 3);
    const c = { ...createNote({ body: '[[Project X]]' }, 4), trashedAt: 5 };
    const all = [target, a, b, c];
    expect(backlinks(all, target).map((n) => n.id)).toEqual([a.id]);
    expect(findByTitle(all, 'PROJECT X')?.id).toBe(target.id);
  });
});
