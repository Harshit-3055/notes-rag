import { useState } from 'react';

export default function NoteEditor({ note, onUpdate, onDelete }) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  if (!note) {
    return (
      <div className="flex h-full items-center justify-center p-8">
        <p className="text-sm text-slate-500">Select a note, or create a new one.</p>
      </div>
    );
  }

  const wordCount = note.body.split(/\s+/).filter(Boolean).length;

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-4 border-b border-slate-800 px-6 py-3">
        <span className="text-xs text-slate-500">
          {wordCount} {wordCount === 1 ? 'word' : 'words'} · saved locally
        </span>

        {confirmingDelete ? (
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400">Delete this note?</span>
            <button
              onClick={() => onDelete(note.id)}
              className="rounded-md bg-red-500/90 px-2.5 py-1 text-xs font-medium text-white transition hover:bg-red-500"
            >
              Delete
            </button>
            <button
              onClick={() => setConfirmingDelete(false)}
              className="rounded-md px-2.5 py-1 text-xs text-slate-400 transition hover:text-slate-200"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            onClick={() => setConfirmingDelete(true)}
            className="rounded-md px-2.5 py-1 text-xs text-slate-400 transition hover:bg-slate-800 hover:text-red-400"
          >
            Delete
          </button>
        )}
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 px-6 py-5">
        <label className="sr-only" htmlFor="note-title">
          Note title
        </label>
        <input
          id="note-title"
          value={note.title}
          onChange={(event) => onUpdate(note.id, { title: event.target.value })}
          placeholder="Note title"
          className="w-full bg-transparent text-2xl font-semibold text-slate-50 placeholder:text-slate-600 focus:outline-none"
        />

        <label className="sr-only" htmlFor="note-body">
          Note body
        </label>
        <textarea
          id="note-body"
          value={note.body}
          onChange={(event) => onUpdate(note.id, { body: event.target.value })}
          placeholder="Start writing. Everything you save here becomes searchable below."
          className="min-h-0 w-full flex-1 resize-none bg-transparent leading-relaxed text-slate-300 placeholder:text-slate-600 focus:outline-none"
        />
      </div>
    </div>
  );
}
