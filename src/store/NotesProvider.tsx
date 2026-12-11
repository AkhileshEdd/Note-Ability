import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { sweep } from '../lib/lifespan';
import { createNote, isEmpty, mergeNotes } from '../lib/notes';
import { applyReview } from '../lib/resurface';
import type { Note, ReviewAction } from '../lib/types';

const STORAGE_KEY = 'noteability:notes:v1';

type NotesApi = {
  ready: boolean;
  notes: Note[];
  /** Ticks every minute so countdowns and "due" state stay fresh. */
  now: number;
  add: (fields: Parameters<typeof createNote>[0]) => Note;
  update: (id: string, patch: Partial<Note>) => void;
  review: (id: string, action: ReviewAction) => void;
  trash: (id: string) => void;
  restore: (id: string) => void;
  destroy: (id: string) => void;
  emptyTrash: () => void;
  discardIfEmpty: (id: string) => void;
  importNotes: (incoming: Note[]) => void;
};

const NotesContext = createContext<NotesApi | null>(null);

export function NotesProvider({ children }: { children: ReactNode }) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef<Note[]>(notes);
  useEffect(() => {
    latest.current = notes;
  }, [notes]);

  // Load once.
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        const loaded: Note[] = raw ? JSON.parse(raw) : [];
        setNotes(sweep(loaded, Date.now()));
      })
      .catch(() => setNotes([]))
      .finally(() => setReady(true));
  }, []);

  // Save shortly after each change; flush when the app goes to background.
  // Never write before the stored notes have loaded, or an early flush would
  // replace them with the empty starting list.
  const loadedRef = useRef(false);
  useEffect(() => {
    loadedRef.current = ready;
  }, [ready]);

  const flush = useCallback(() => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    if (!loadedRef.current) return Promise.resolve();
    return AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(latest.current));
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(flush, 400);
  }, [notes, ready, flush]);

  // Clock: expire self-destructing notes and refresh due state.
  const tick = useCallback(() => {
    const t = Date.now();
    setNow(t);
    setNotes((prev) => sweep(prev, t));
  }, []);

  useEffect(() => {
    const id = setInterval(tick, 60 * 1000);
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') flush();
      else tick();
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [flush, tick]);

  const api = useMemo<NotesApi>(() => {
    const patch = (id: string, f: (n: Note) => Note) =>
      setNotes((prev) => prev.map((n) => (n.id === id ? f(n) : n)));

    return {
      ready,
      notes,
      now,
      add: (fields) => {
        const note = createNote(fields);
        setNotes((prev) => [note, ...prev]);
        return note;
      },
      update: (id, p) => patch(id, (n) => ({ ...n, ...p, updatedAt: Date.now() })),
      review: (id, action) => patch(id, (n) => applyReview(n, action, Date.now())),
      trash: (id) => patch(id, (n) => ({ ...n, trashedAt: Date.now(), pinned: false })),
      restore: (id) =>
        patch(id, (n) => ({
          ...n,
          trashedAt: null,
          // A restored self-destructing note would vanish again at once.
          expiresAt: n.expiresAt !== null && n.expiresAt <= Date.now() ? null : n.expiresAt,
        })),
      destroy: (id) => setNotes((prev) => prev.filter((n) => n.id !== id)),
      emptyTrash: () => setNotes((prev) => prev.filter((n) => n.trashedAt === null)),
      discardIfEmpty: (id) => setNotes((prev) => prev.filter((n) => n.id !== id || !isEmpty(n))),
      importNotes: (incoming) => setNotes((prev) => mergeNotes(prev, incoming)),
    };
  }, [notes, ready, now]);

  return <NotesContext.Provider value={api}>{children}</NotesContext.Provider>;
}

export function useNotes(): NotesApi {
  const ctx = useContext(NotesContext);
  if (!ctx) throw new Error('useNotes must be used inside NotesProvider');
  return ctx;
}
