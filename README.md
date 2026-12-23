<img src="docs/banner.svg" alt="Notes. Ask your notes a question and see where the answer came from." width="100%">

# Notes — a small RAG application

A note-taking app whose notes you can search and ask questions about. Answers are
generated from your own notes and cite the passages they came from.

![A question about retrieval, with the four matching passages, their scores and the words that matched](docs/screenshot.webp)

The retrieval pipeline is written from scratch rather than pulled from a library,
so every stage — chunking, weighting, ranking — is visible and inspectable in the
UI alongside the answer.

## Running it

```bash
npm install
npm run dev
```

Open http://localhost:5173. This starts the Vite dev server and the API server
together.

Note-taking and search work immediately, with no configuration. To enable
answer generation:

```bash
cp .env.example .env
# add your key from https://console.anthropic.com/settings/keys
```

Without a key the app says so up front and stays in retrieval-only mode rather
than failing when you ask something.

## Deploying

The app is set up for Vercel with no configuration: Vite is auto-detected, and
each file in `api/` becomes a serverless function.

1. Import the repository at [vercel.com/new](https://vercel.com/new).
2. Add `ANTHROPIC_API_KEY` under **Settings → Environment Variables**.
3. Deploy.

The key is read server-side inside the function, so it is never exposed to the
browser. Without it the deployment still builds and search still works — the Ask
button explains that generation is not configured rather than erroring.

`api/_lib/ask.js` holds the handlers; `server/index.js` mounts those same
handlers in Express for local development, so the two environments cannot drift.

## How it works

```
note ─► chunk ─► TF-IDF vector ─┐
                                ├─► cosine similarity ─► top-k passages ─► Claude ─► cited answer
              query ─► vector ──┘
```

**Chunking** (`src/lib/retrieval.js`). Notes are split into 60-word windows with
20 words of overlap. The overlap matters: a passage that straddles a boundary
would otherwise be split across two chunks and match neither query well.

**Weighting.** Each chunk becomes a sparse TF-IDF vector. Term frequency is
scaled sublinearly — the tenth mention of a word says much less than the second —
and inverse document frequency down-weights terms common across the whole corpus.
Vectors are L2-normalized so long chunks don't outrank short ones just by
containing more words.

**Ranking.** Cosine similarity, which because the vectors are pre-normalized is a
plain dot product over shared terms. Results are deduplicated to one chunk per
note so a single long note can't crowd out everything else.

**Generation** (`api/_lib/ask.js`). The top passages are numbered and passed to
Claude with an instruction to cite them inline and to refuse rather than guess
when the notes don't cover the question. The answer streams back token by token.

## Design decisions

**Sparse retrieval instead of an embedding API.** TF-IDF has a real ceiling — it
matches vocabulary, not meaning, so a query about "cars" won't find a note about
"automobiles". The tradeoff buys three things that matter more for this project:
retrieval runs offline with no key and no per-query cost, the ranking is fully
explainable (the UI shows exactly which terms fired), and there's no vector store
to operate. `embed()` is the seam — everything downstream operates on plain
vectors, so swapping in dense embeddings would not change the ranking or
generation code.

**The API key never reaches the browser.** Bundlers inline environment variables
at build time, so a key referenced in client code ships as a literal string in a
JavaScript file anyone can read. Retrieval runs client-side; only the generation
call is proxied through a small Express server that holds the credential. That
server is also the natural place for rate limiting and request validation, none
of which can be enforced client-side.

**Retrieval is shown, not hidden.** The panel lists the retrieved passages with
their similarity scores and matched terms before and alongside the answer. When a
RAG system gives a bad answer the cause is usually retrieval, not generation, and
you can't tell which without seeing what was retrieved.

**Citations are clickable.** Each `[n]` in the answer jumps to the passage it
refers to. Grounding the reader can't verify isn't really grounding.

## Known limitations

- **Vocabulary matching only.** Paraphrased queries miss. Hybrid search — running
  sparse and dense retrieval and fusing the rankings — is the standard fix, and
  the usual next step.
- **The index rebuilds on every edit.** At this corpus size that's a few
  milliseconds. It would need to become incremental somewhere in the low
  thousands of notes.
- **Notes live in `localStorage`**, so they're per-browser and don't sync.
- **No evaluation harness.** A golden set of question/answer pairs measuring
  recall@k and answer faithfulness is what I'd add first before tuning chunk size
  or the prompt, since without it every change is a guess.

## Layout

```
api/_lib/ask.js          Generation handlers — hold the key, stream the answer
api/ask.js, api/health.js  Vercel serverless entry points
server/index.js          Express wrapper around the same handlers, for local dev
src/lib/retrieval.js     Chunking, TF-IDF, cosine similarity
src/lib/storage.js       localStorage persistence
src/hooks/useNotes.js    CRUD state + index rebuilding
src/hooks/useAsk.js      SSE streaming client
src/components/          NoteList, NoteEditor, AskPanel
```

Built with React, Vite, and Tailwind. `claude-opus-5` for generation.
