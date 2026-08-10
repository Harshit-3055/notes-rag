import { useMemo, useState } from 'react';
import { search } from '../lib/retrieval';

/**
 * Render inline [n] citations as visible chips so a claim can be traced back to
 * the passage it came from. Grounding the reader can't verify isn't grounding.
 */
function AnswerText({ text, onCitationClick }) {
  const parts = text.split(/(\[\d+\])/g);

  return (
    <p className="whitespace-pre-wrap leading-relaxed text-slate-200">
      {parts.map((part, i) => {
        const match = part.match(/^\[(\d+)\]$/);
        if (!match) return <span key={i}>{part}</span>;

        const index = Number(match[1]);
        return (
          <button
            key={i}
            onClick={() => onCitationClick(index)}
            title={`Jump to source ${index}`}
            className="mx-0.5 rounded bg-indigo-500/20 px-1.5 py-0.5 align-baseline text-xs font-medium text-indigo-300 transition hover:bg-indigo-500/35"
          >
            {index}
          </button>
        );
      })}
    </p>
  );
}

function SourceCard({ source, index, onOpenNote }) {
  return (
    <li
      id={`source-${index}`}
      className="rounded-lg border border-slate-800 bg-slate-900/60 p-3 transition target:border-indigo-500/60"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex size-5 shrink-0 items-center justify-center rounded bg-indigo-500/20 text-xs font-medium text-indigo-300">
            {index}
          </span>
          <button
            onClick={() => onOpenNote(source.noteId)}
            className="truncate text-sm font-medium text-slate-200 transition hover:text-indigo-300 hover:underline"
          >
            {source.noteTitle || 'Untitled note'}
          </button>
        </div>
        <span
          title="Cosine similarity against the query vector"
          className="shrink-0 font-mono text-xs text-slate-500"
        >
          {source.score.toFixed(3)}
        </span>
      </div>

      <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-slate-400">{source.text}</p>

      {source.matchedTerms.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {source.matchedTerms.slice(0, 8).map((term) => (
            <span
              key={term}
              className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] text-slate-400"
            >
              {term}
            </span>
          ))}
        </div>
      )}
    </li>
  );
}

export default function AskPanel({ index, onOpenNote, askState }) {
  const [query, setQuery] = useState('');
  const { ask, reset, answer, status, error, generationAvailable } = askState;

  // Retrieval runs live as the user types — it is local and cheap, so there is
  // no reason to make them press a button to see what would be retrieved.
  const sources = useMemo(() => (query.trim() ? search(index, query) : []), [index, query]);

  const isStreaming = status === 'streaming';

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!query.trim() || sources.length === 0 || isStreaming) return;
    ask(query, sources);
  };

  const scrollToSource = (i) => {
    document.getElementById(`source-${i}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      <div className="border-b border-slate-800 px-6 py-5">
        <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row">
          <input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              if (status !== 'idle') reset();
            }}
            placeholder="Ask something, or search by meaning…"
            aria-label="Question"
            className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
          <button
            type="submit"
            disabled={sources.length === 0 || isStreaming || generationAvailable === false}
            title={
              generationAvailable === false
                ? 'Set ANTHROPIC_API_KEY in .env to enable answers'
                : undefined
            }
            className="rounded-lg bg-indigo-500 px-5 py-2.5 font-medium text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
          >
            {isStreaming ? 'Answering…' : 'Ask'}
          </button>
        </form>

        <p className="mt-2 text-xs text-slate-500">
          {query.trim()
            ? `${sources.length} of ${index.chunkCount} chunks matched.`
            : `${index.chunkCount} chunks indexed across your notes.`}
          {generationAvailable === false && (
            <span className="text-amber-500/90">
              {' '}
              · Search is live; add an API key to generate answers.
            </span>
          )}
        </p>
      </div>

      <div className="flex-1 px-6 py-5">
        {error && (
          <div className="mb-5 rounded-lg border border-red-900/60 bg-red-950/40 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        {(answer || isStreaming) && (
          <section className="mb-6">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Answer
            </h3>
            <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4">
              <AnswerText text={answer} onCitationClick={scrollToSource} />
              {isStreaming && (
                <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-indigo-400 align-text-bottom" />
              )}
            </div>
          </section>
        )}

        {query.trim() === '' ? (
          <div className="pt-6 text-center">
            <p className="text-sm text-slate-500">
              Type a question above. Matching passages are retrieved as you type.
            </p>
          </div>
        ) : sources.length === 0 ? (
          <p className="pt-6 text-center text-sm text-slate-500">
            Nothing matched. Try different wording, or add notes on this topic.
          </p>
        ) : (
          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Retrieved context
            </h3>
            <ul className="space-y-2">
              {sources.map((source, i) => (
                <SourceCard
                  key={source.noteId}
                  source={source}
                  index={i + 1}
                  onOpenNote={onOpenNote}
                />
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
