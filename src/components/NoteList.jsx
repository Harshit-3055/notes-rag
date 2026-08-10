function formatDate(iso) {
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/** Strip whitespace runs so the preview line does not render blank. */
function preview(body) {
  const flat = body.replace(/\s+/g, ' ').trim();
  return flat.length > 70 ? `${flat.slice(0, 70)}…` : flat || 'Empty note';
}

export default function NoteList({ notes, selectedId, onSelect, onCreate }) {
  return (
    <aside className="flex h-full w-full flex-col border-r border-slate-800 bg-slate-900/50 md:w-72 lg:w-80">
      <div className="flex items-center justify-between gap-2 border-b border-slate-800 px-4 py-3">
        <h2 className="text-sm font-semibold text-slate-200">
          Notes <span className="text-slate-500">({notes.length})</span>
        </h2>
        <button
          onClick={onCreate}
          className="rounded-md bg-indigo-500 px-2.5 py-1 text-sm font-medium text-white transition hover:bg-indigo-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
        >
          New
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {notes.length === 0 ? (
          <p className="px-4 py-6 text-sm text-slate-500">
            No notes yet. Create one to get started.
          </p>
        ) : (
          <ul>
            {notes.map((note) => {
              const isSelected = note.id === selectedId;
              return (
                <li key={note.id}>
                  <button
                    onClick={() => onSelect(note.id)}
                    aria-current={isSelected ? 'true' : undefined}
                    className={`w-full border-l-2 px-4 py-3 text-left transition ${
                      isSelected
                        ? 'border-indigo-400 bg-slate-800/70'
                        : 'border-transparent hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-sm font-medium text-slate-100">
                        {note.title || 'Untitled note'}
                      </span>
                      <span className="shrink-0 text-xs text-slate-500">
                        {formatDate(note.updatedAt)}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs text-slate-400">{preview(note.body)}</p>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
}
