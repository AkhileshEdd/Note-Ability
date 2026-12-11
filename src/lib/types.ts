export type Resurface = {
  /** Index into RESURFACE_INTERVALS_DAYS for the *current* wait. */
  stage: number;
  /** Epoch ms when the note should come back. */
  nextAt: number;
};

export type Note = {
  id: string;
  title: string;
  body: string;
  createdAt: number;
  updatedAt: number;
  pinned: boolean;
  archived: boolean;
  /** Self-destruct time. When reached the note moves to Trash. */
  expiresAt: number | null;
  /** Spaced resurfacing schedule; null means the note never comes back on its own. */
  resurface: Resurface | null;
  /** When the note went to Trash; null while it is live. */
  trashedAt: number | null;
};

export type ReviewAction = 'keep' | 'snooze' | 'done' | 'stop';
