import { useCallback, useEffect, useMemo, useState } from 'react';
import { loadNotes, saveNotes } from '../lib/storage';
import { SEED_NOTES } from '../lib/seedNotes';
import { buildIndex } from '../lib/retrieval';

const newId = () =>
  // crypto.randomUUID needs a secure context; the counter fallback keeps this
  // working over plain http on a LAN address.
  globalThis.crypto?.randomUUID?.() ?? `note-${Date.now()}-${Math.random().toString(36).slice(2)}`;

export function useNotes() {
  // Lazy initializer: read storage once on mount rather than on every render.
  const [notes, setNotes] = useState(() => loadNotes() ?? SEED_NOTES);

  useEffect(() => {
    saveNotes(notes);
  }, [notes]);

  const createNote = useCallback(() => {
    const now = new Date().toISOString();
    const note = { id: newId(), title: 'Untitled note', body: '', createdAt: now, updatedAt: now };
    setNotes((current) => [note, ...current]);
    return note.id;
  }, []);

  const updateNote = useCallback((id, patch) => {
    setNotes((current) =>
      current.map((note) =>
        note.id === id ? { ...note, ...patch, updatedAt: new Date().toISOString() } : note,
      ),
    );
  }, []);

  const deleteNote = useCallback((id) => {
    setNotes((current) => current.filter((note) => note.id !== id));
  }, []);

  // Re-indexing on every keystroke is fine at this corpus size — it is a few
  // milliseconds of pure computation, and memoizing keeps it off unrelated renders.
  const index = useMemo(() => buildIndex(notes), [notes]);

  return { notes, index, createNote, updateNote, deleteNote };
}
