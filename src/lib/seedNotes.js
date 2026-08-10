/**
 * Seed notes for a first run.
 *
 * These are deliberately varied in topic and long enough to produce multiple
 * chunks, so retrieval has something real to rank on an empty install.
 */
export const SEED_NOTES = [
  {
    id: 'seed-1',
    title: 'Why chunk size matters in retrieval',
    body: `Chunking is the decision that quietly determines retrieval quality. Chunks that are too large dilute the signal: a single relevant sentence gets averaged together with hundreds of irrelevant tokens, and the similarity score drops below chunks that are shorter but only tangentially related. Chunks that are too small lose the context needed to answer anything, so the model receives fragments it cannot reason over.

Overlapping windows are the usual compromise. If a passage happens to straddle a boundary it would otherwise be split across two chunks and match neither query well. An overlap of roughly a third of the window size is a common starting point, tuned from there against real queries.`,
    createdAt: '2026-07-02T09:00:00.000Z',
    updatedAt: '2026-07-02T09:00:00.000Z',
  },
  {
    id: 'seed-2',
    title: 'Sparse versus dense retrieval',
    body: `Sparse retrieval represents text as a high-dimensional vector where each dimension is a vocabulary term. TF-IDF and BM25 are the classic examples. They are fast, need no training, run entirely offline, and are trivially interpretable: you can point at exactly which terms caused a match.

Dense retrieval maps text into a learned continuous space where semantically similar passages land near each other even when they share no vocabulary. A query about "car" can match a passage about "automobile". The cost is an embedding model, an inference call per document, and a vector store to search.

Hybrid search runs both and fuses the rankings, usually with reciprocal rank fusion. In practice this beats either approach alone, because sparse handles rare exact terms like error codes and identifiers, while dense handles paraphrase.`,
    createdAt: '2026-07-05T14:30:00.000Z',
    updatedAt: '2026-07-05T14:30:00.000Z',
  },
  {
    id: 'seed-3',
    title: 'Grounding and hallucination',
    body: `The point of retrieval augmentation is not just to give a model more information — it is to constrain what the model is allowed to assert. A grounded answer cites the passage it came from, which makes it checkable by the reader.

Two failure modes matter. The first is answering from parametric knowledge when the retrieved context does not actually support the claim; the fix is an explicit instruction to refuse rather than guess, and evaluation that rewards abstention. The second is retrieval simply missing the relevant passage, in which case the model is asked to answer from context that never contained the answer. Measuring these separately matters: retrieval recall and answer faithfulness are different numbers with different fixes.`,
    createdAt: '2026-07-11T08:15:00.000Z',
    updatedAt: '2026-07-11T08:15:00.000Z',
  },
  {
    id: 'seed-4',
    title: 'Evaluating a retrieval pipeline',
    body: `Evaluate the stages separately before evaluating the whole. Retrieval is measured with recall at k — of the passages that genuinely contain the answer, how many appear in the top k results. If recall at k is low, no amount of prompt engineering downstream will save the answer.

Generation quality is measured on faithfulness (does every claim trace to a retrieved passage) and answer relevance (does it address the question asked). A model-graded rubric works well here, provided the rubric is specific enough to be applied consistently.

Build a small golden set of question and answer pairs early, even twenty examples. Without it, every change to chunk size, ranking, or prompt is a guess that feels like progress.`,
    createdAt: '2026-07-18T16:45:00.000Z',
    updatedAt: '2026-07-18T16:45:00.000Z',
  },
  {
    id: 'seed-5',
    title: 'Keeping API keys out of the browser',
    body: `Any key shipped to a browser is public. Bundlers inline environment variables at build time, so a key referenced in client code ends up as a literal string in a JavaScript file that anyone can read from devtools. Prefixing it differently or storing it in localStorage changes nothing.

The fix is a server the client talks to instead. The browser sends the request to your own endpoint, the server attaches the credential and calls the upstream API, and the response comes back. This also gives you the place to put rate limiting, request validation, and usage logging, none of which can be enforced client-side.`,
    createdAt: '2026-07-24T11:20:00.000Z',
    updatedAt: '2026-07-24T11:20:00.000Z',
  },
  {
    id: 'seed-6',
    title: 'Cosine similarity, briefly',
    body: `Cosine similarity measures the angle between two vectors, ignoring their magnitude. For text this is what you want: a long document should not outrank a short one merely for containing more words.

If both vectors are normalized to unit length in advance, the cosine reduces to a plain dot product, which is a single pass over the shared terms. For sparse vectors stored as maps, iterating the smaller of the two and looking up terms in the larger keeps the work proportional to the shorter vector rather than the vocabulary.`,
    createdAt: '2026-08-01T13:05:00.000Z',
    updatedAt: '2026-08-01T13:05:00.000Z',
  },
];
