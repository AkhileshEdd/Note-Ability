/**
 * Offline "smart" reading of a note: dates and times, links, phone numbers,
 * e-mail addresses, checklists and [[wiki links]]. Everything here is plain
 * pattern matching that runs on the phone — nothing is sent anywhere.
 */
import { DAY } from './time';
import type { Note } from './types';

export type DetectedDate = { text: string; index: number; date: Date };

export type SmartAction =
  | { kind: 'date'; label: string; date: Date }
  | { kind: 'link'; label: string; url: string }
  | { kind: 'phone'; label: string; tel: string }
  | { kind: 'email'; label: string; address: string };

export type ChecklistItem = { line: number; text: string; done: boolean };

// ---------------------------------------------------------------- dates

const MONTHS: Record<string, number> = {
  jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2, apr: 3, april: 3,
  may: 4, jun: 5, june: 5, jul: 6, july: 6, aug: 7, august: 7, sep: 8, sept: 8,
  september: 8, oct: 9, october: 9, nov: 10, november: 10, dec: 11, december: 11,
};
const WEEKDAYS: Record<string, number> = {
  sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6,
};
const MONTH_RE = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join('|');
const WEEKDAY_RE = Object.keys(WEEKDAYS).join('|');

/** A time written right after a date: "at 3pm", "3:30 pm", "@ 15:00", " 18:45". */
const TIME_AFTER = /^(?:\s*(?:at|@)\s*|\s+)(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i;

type Rule = {
  re: RegExp;
  resolve: (m: RegExpExecArray, now: Date) => Date | null;
  /** A weekday that has already passed today means the same day next week. */
  rollsWeekly?: boolean;
};

function atStartOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function addDays(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

const RULES: Rule[] = [
  {
    re: /\b(today|tonight|tomorrow|tmrw)\b/gi,
    resolve: (m, now) => {
      const w = m[1].toLowerCase();
      const base = atStartOfDay(now);
      if (w === 'today') return base;
      if (w === 'tonight') return new Date(base.getTime() + 20 * 60 * 60 * 1000);
      return addDays(base, 1);
    },
  },
  {
    re: new RegExp(`\\b(next\\s+|this\\s+|on\\s+)?(${WEEKDAY_RE})\\b`, 'gi'),
    resolve: (m, now) => {
      const target = WEEKDAYS[m[2].toLowerCase()];
      let diff = (target - now.getDay() + 7) % 7;
      if (diff === 0 && m[1]?.trim().toLowerCase() === 'next') diff = 7;
      return addDays(atStartOfDay(now), diff);
    },
    rollsWeekly: true,
  },
  {
    re: /\bin\s+(\d{1,3})\s+(day|days|week|weeks)\b/gi,
    resolve: (m, now) => {
      const n = parseInt(m[1], 10);
      return addDays(atStartOfDay(now), m[2].toLowerCase().startsWith('week') ? n * 7 : n);
    },
  },
  {
    re: new RegExp(`\\b(${MONTH_RE})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`, 'gi'),
    resolve: (m, now) => monthDay(MONTHS[m[1].toLowerCase()], parseInt(m[2], 10), now),
  },
  {
    re: new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTH_RE})\\b`, 'gi'),
    resolve: (m, now) => monthDay(MONTHS[m[2].toLowerCase()], parseInt(m[1], 10), now),
  },
];

/** A month/day in the coming twelve months (rolls to next year if already past). */
function monthDay(month: number, day: number, now: Date): Date | null {
  if (day < 1 || day > 31) return null;
  let d = new Date(now.getFullYear(), month, day);
  if (d.getMonth() !== month) return null; // e.g. Feb 31
  if (d.getTime() < atStartOfDay(now).getTime()) d = new Date(now.getFullYear() + 1, month, day);
  return d;
}

function parseTime(h: string, min: string | undefined, ampm: string | undefined): [number, number] | null {
  let hour = parseInt(h, 10);
  const minute = min ? parseInt(min, 10) : 0;
  if (minute > 59) return null;
  if (ampm) {
    if (hour < 1 || hour > 12) return null;
    const pm = ampm.toLowerCase() === 'pm';
    if (hour === 12) hour = pm ? 12 : 0;
    else if (pm) hour += 12;
  } else if (hour > 23) {
    return null;
  }
  return [hour, minute];
}

/**
 * Find dates in free text. A date without a time gets 09:00 ("tonight" 20:00).
 * A bare time ("call at 5pm") means today, or tomorrow if it has passed.
 */
export function detectDates(text: string, now: Date = new Date()): DetectedDate[] {
  type Hit = DetectedDate & { end: number };
  const hits: Hit[] = [];

  for (const rule of RULES) {
    rule.re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = rule.re.exec(text))) {
      const day = rule.resolve(m, now);
      if (!day) continue;
      let end = m.index + m[0].length;
      const date = new Date(day);
      const isTonight = m[0].toLowerCase() === 'tonight';
      if (!isTonight) date.setHours(9, 0, 0, 0);

      const t = TIME_AFTER.exec(text.slice(end));
      // Only accept a following number as a time when it is clearly one.
      if (t && (t[2] !== undefined || t[3] !== undefined)) {
        const hm = parseTime(t[1], t[2], t[3]);
        if (hm) {
          date.setHours(hm[0], hm[1], 0, 0);
          end += t[0].length;
        }
      }
      if (rule.rollsWeekly && date.getTime() < now.getTime()) date.setDate(date.getDate() + 7);
      hits.push({ text: text.slice(m.index, end).trim(), index: m.index, end, date });
    }
  }

  // Bare times: "at 5pm", "at 17:30", "5:30pm".
  const bare = /\b(?:at\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?|(\d{1,2})(?::(\d{2}))?\s*(am|pm))\b/gi;
  let b: RegExpExecArray | null;
  while ((b = bare.exec(text))) {
    const h = b[1] ?? b[4];
    const min = b[2] ?? b[5];
    const ampm = b[3] ?? b[6];
    if (b[1] !== undefined && min === undefined && ampm === undefined) continue; // "at 5" is too vague
    const hm = parseTime(h, min, ampm);
    if (!hm) continue;
    const date = atStartOfDay(now);
    date.setHours(hm[0], hm[1], 0, 0);
    if (date.getTime() <= now.getTime()) date.setTime(date.getTime() + DAY);
    hits.push({ text: b[0], index: b.index, end: b.index + b[0].length, date });
  }

  // Keep the longest match where matches overlap.
  hits.sort((a, b) => a.index - b.index || b.end - a.end);
  const out: DetectedDate[] = [];
  let lastEnd = -1;
  for (const h of hits) {
    if (h.index < lastEnd) continue;
    out.push({ text: h.text, index: h.index, date: h.date });
    lastEnd = h.end;
  }
  return out;
}

// ---------------------------------------------------------------- contacts & links

const URL_RE = /\b(?:https?:\/\/|www\.)[^\s<>()"]+/gi;
const EMAIL_RE = /\b[\w.+-]+@[\w-]+(?:\.[\w-]+)+\b/g;
const PHONE_RE = /(?:\+\d{1,3}[\s.-]?)?(?:\(\d{1,4}\)[\s.-]?)?\d[\d\s.-]{5,}\d/g;

function trimTrailingPunctuation(s: string): string {
  return s.replace(/[.,;:!?'"]+$/, '');
}

/** Blank out spans so later patterns cannot match inside them. */
function mask(text: string, re: RegExp): string {
  return text.replace(re, (s) => ' '.repeat(s.length));
}

export function detectSmartActions(text: string, now: Date = new Date()): SmartAction[] {
  const actions: SmartAction[] = [];
  const seen = new Set<string>();
  const push = (key: string, a: SmartAction) => {
    if (seen.has(key)) return;
    seen.add(key);
    actions.push(a);
  };

  for (const m of text.match(URL_RE) ?? []) {
    const raw = trimTrailingPunctuation(m);
    const url = raw.toLowerCase().startsWith('www.') ? `https://${raw}` : raw;
    const label = raw.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/$/, '');
    push(`link:${url}`, { kind: 'link', label: label.length > 32 ? `${label.slice(0, 31)}…` : label, url });
  }

  const withoutUrls = mask(text, URL_RE);
  for (const m of withoutUrls.match(EMAIL_RE) ?? []) {
    push(`email:${m.toLowerCase()}`, { kind: 'email', label: m, address: m });
  }

  const plain = mask(mask(mask(withoutUrls, EMAIL_RE), /\d{1,2}:\d{2}/g), /\b\d{4}-\d{2}-\d{2}\b/g);
  for (const m of plain.match(PHONE_RE) ?? []) {
    const label = m.trim();
    const digits = label.replace(/\D/g, '');
    if (digits.length < 7 || digits.length > 15) continue;
    const tel = (label.startsWith('+') ? '+' : '') + digits;
    push(`tel:${tel}`, { kind: 'phone', label, tel });
  }

  for (const d of detectDates(text, now)) {
    if (d.date.getTime() < now.getTime() - 60 * 1000) continue; // only upcoming
    push(`date:${d.date.getTime()}`, { kind: 'date', label: d.text, date: d.date });
  }

  return actions;
}

/** The earliest upcoming date in the note, if any. */
export function nextDate(text: string, now: Date = new Date()): Date | null {
  let best: Date | null = null;
  for (const d of detectDates(text, now)) {
    if (d.date.getTime() < now.getTime()) continue;
    if (!best || d.date < best) best = d.date;
  }
  return best;
}

// ---------------------------------------------------------------- checklists

const CHECK_RE = /^(\s*[-*]\s*)\[( |x|X)\](\s?)(.*)$/;

export function parseChecklist(body: string): ChecklistItem[] {
  const items: ChecklistItem[] = [];
  body.split('\n').forEach((line, i) => {
    const m = CHECK_RE.exec(line);
    if (m) items.push({ line: i, text: m[4], done: m[2] !== ' ' });
  });
  return items;
}

export function toggleChecklistLine(body: string, lineIndex: number): string {
  const lines = body.split('\n');
  const m = CHECK_RE.exec(lines[lineIndex] ?? '');
  if (!m) return body;
  lines[lineIndex] = `${m[1]}[${m[2] === ' ' ? 'x' : ' '}]${m[3]}${m[4]}`;
  return lines.join('\n');
}

// ---------------------------------------------------------------- titles & [[links]]

export function displayTitle(note: Pick<Note, 'title' | 'body'>): string {
  const t = note.title.trim();
  if (t) return t;
  const first = note.body
    .split('\n')
    .map((l) => l.replace(CHECK_RE, '$4').replace(/^#+\s*/, '').trim())
    .find((l) => l.length > 0);
  if (!first) return 'Untitled';
  return first.length > 60 ? `${first.slice(0, 59)}…` : first;
}

export function extractLinks(body: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const m of body.matchAll(/\[\[([^\[\]\n]+)\]\]/g)) {
    const title = m[1].trim();
    const key = title.toLowerCase();
    if (title && !seen.has(key)) {
      seen.add(key);
      out.push(title);
    }
  }
  return out;
}

export function findByTitle(notes: Note[], title: string): Note | undefined {
  const key = title.trim().toLowerCase();
  return notes.find((n) => n.trashedAt === null && displayTitle(n).toLowerCase() === key);
}

/** Live notes whose body links to `note` by its title. */
export function backlinks(notes: Note[], note: Note): Note[] {
  const key = displayTitle(note).toLowerCase();
  if (key === 'untitled') return [];
  return notes.filter(
    (n) =>
      n.id !== note.id &&
      n.trashedAt === null &&
      extractLinks(n.body).some((l) => l.toLowerCase() === key),
  );
}
