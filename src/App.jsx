import { useEffect, useState } from 'react';
import NoteList from './components/NoteList';
import NoteEditor from './components/NoteEditor';
import AskPanel from './components/AskPanel';
import { useNotes } from './hooks/useNotes';
import { useAsk } from './hooks/useAsk';

export default function App() {
  const { notes, index, createNote, updateNote, deleteNote } = useNotes();
  const askState = useAsk();

  const [view, setView] = useState('ask'); // 'ask' | 'edit'
  const [selectedId, setSelectedId] = useState(() => notes[0]?.id ?? null);

  // Keep the selection valid: after a delete the previously selected note is
  // gone, so fall back to whatever is now first.
  useEffect(() => {
    if (notes.length === 0) {
      setSelectedId(null);
    } else if (!notes.some((note) => note.id === selectedId)) {
      setSelectedId(notes[0].id);
    }
  }, [notes, selectedId]);

  const selectedNote = notes.find((note) => note.id === selectedId) ?? null;

  const handleCreate = () => {
    setSelectedId(createNote());
    setView('edit');
  };

  const handleOpenNote = (id) => {
    setSelectedId(id);
    setView('edit');
  };

  return (
    <div className="flex h-dvh flex-col bg-slate-950 text-slate-100">
      <header className="flex shrink-0 items-center justify-between gap-4 border-b border-slate-800 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-baseline gap-3">
          <h1 className="truncate text-base font-semibold text-slate-50">Notes</h1>
          <span className="hidden truncate text-xs text-slate-500 sm:inline">
            searchable by meaning, answerable with citations
          </span>
        </div>

        <nav className="flex shrink-0 rounded-lg border border-slate-800 bg-slate-900 p-0.5">
          {[
            ['ask', 'Ask'],
            ['edit', 'Edit'],
          ].map(([value, label]) => (
            <button
              key={value}
              onClick={() => setView(value)}
              aria-pressed={view === value}
              className={`rounded-md px-3 py-1 text-sm font-medium transition ${
                view === value
                  ? 'bg-slate-700 text-slate-50'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* The list is a persistent sidebar on wide screens; on narrow ones it
            would crowd the editor, so it is hidden and reachable via citations. */}
        <div className="hidden md:block">
          <NoteList
            notes={notes}
            selectedId={selectedId}
            onSelect={handleOpenNote}
            onCreate={handleCreate}
          />
        </div>

        <main className="min-w-0 flex-1">
          {view === 'ask' ? (
            <AskPanel index={index} onOpenNote={handleOpenNote} askState={askState} />
          ) : (
            <NoteEditor note={selectedNote} onUpdate={updateNote} onDelete={deleteNote} />
          )}
        </main>
      </div>

      {/* Creating a note is the primary action on mobile, where the sidebar
          (and its New button) is hidden. */}
      <button
        onClick={handleCreate}
        aria-label="New note"
        className="fixed bottom-5 right-5 flex size-12 items-center justify-center rounded-full bg-indigo-500 text-2xl leading-none text-white shadow-lg transition hover:bg-indigo-400 md:hidden"
      >
        +
      </button>
    </div>
  );
}
