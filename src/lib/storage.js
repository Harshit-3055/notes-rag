/**
 * localStorage persistence with a version tag.
 *
 * The version lets a future schema change detect and discard notes written by an
 * older build rather than crashing on an unexpected shape.
 */
const STORAGE_KEY = 'notes-rag:v1';

export function loadNotes() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;

    // Storage is user-editable, so validate rather than trust.
    return parsed.filter(
      (note) =>
        note &&
        typeof note.id === 'string' &&
        typeof note.title === 'string' &&
        typeof note.body === 'string',
    );
  } catch {
    // Corrupt or unavailable storage (private mode, quota) falls back to seeds.
    return null;
  }
}

export function saveNotes(notes) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
  } catch {
    // Persisting is best-effort; losing it should never break the session.
  }
}
