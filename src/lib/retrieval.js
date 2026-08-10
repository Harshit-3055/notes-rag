/**
 * A small, dependency-free retrieval engine.
 *
 * This is the "R" in RAG, implemented from first principles so the mechanics are
 * visible: documents are split into overlapping chunks, each chunk is embedded as
 * a sparse TF-IDF vector, and queries are scored by cosine similarity.
 *
 * Using TF-IDF rather than a hosted embedding model is a deliberate tradeoff:
 * retrieval runs offline, costs nothing, and stays inspectable. The seam for
 * swapping in dense embeddings is `embed()` — everything downstream operates on
 * plain vectors and would not change.
 */

// Tokens that appear in nearly every note carry no discriminative signal, so they
// only add noise to the similarity scores.
const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'but', 'by', 'for', 'from', 'has',
  'have', 'he', 'her', 'his', 'i', 'in', 'is', 'it', 'its', 'me', 'my', 'not',
  'of', 'on', 'or', 'she', 'so', 'that', 'the', 'their', 'them', 'then', 'there',
  'these', 'they', 'this', 'to', 'was', 'we', 'were', 'what', 'when', 'which',
  'who', 'will', 'with', 'you', 'your',
]);

const CHUNK_SIZE = 60;
const CHUNK_OVERLAP = 20;

/**
 * Collapse surface variations so "running", "runs" and "run" share a term.
 * A light suffix strip is enough here — a full Porter stemmer would be more
 * accurate but much harder to read, and the corpus is small.
 */
function stem(token) {
  // "pass" and "loss" end in -s but are not plurals; stripping would strand
  // them apart from their own inflections ("passed" → "pass").
  if (token.endsWith('ss')) return token;

  for (const suffix of ['ing', 'edly', 'ed', 'ly', 'es', 's']) {
    if (token.length > suffix.length + 2 && token.endsWith(suffix)) {
      const stripped = token.slice(0, -suffix.length);
      // English doubles a final consonant before -ing/-ed ("overlap" →
      // "overlapping"). Without undoubling, the inflected and base forms stem
      // to different terms and never match each other. l/s/z are excluded
      // because they double legitimately ("call", "pass").
      if (
        (suffix === 'ing' || suffix === 'ed') &&
        stripped.length > 2 &&
        stripped.at(-1) === stripped.at(-2) &&
        !'lsz'.includes(stripped.at(-1))
      ) {
        return stripped.slice(0, -1);
      }
      return stripped;
    }
  }
  return token;
}

export function tokenize(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token))
    .map(stem);
}

/**
 * Split a note into overlapping windows of tokens.
 *
 * Overlap matters: a passage that straddles a boundary would otherwise be split
 * across two chunks and match neither query well. Each chunk keeps the character
 * span it came from so the UI can quote the original text rather than the
 * stemmed tokens.
 */
export function chunkNote(note) {
  const words = note.body.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const chunks = [];
  const stride = CHUNK_SIZE - CHUNK_OVERLAP;

  for (let start = 0; start < words.length; start += stride) {
    const window = words.slice(start, start + CHUNK_SIZE);
    chunks.push({
      id: `${note.id}:${start}`,
      noteId: note.id,
      noteTitle: note.title,
      // The title is prepended so a query matching the title also surfaces the
      // note's body, which is usually what the reader means.
      tokens: tokenize(`${note.title} ${window.join(' ')}`),
      text: window.join(' '),
    });
    if (start + CHUNK_SIZE >= words.length) break;
  }

  return chunks;
}

function termFrequencies(tokens) {
  const counts = new Map();
  for (const token of tokens) {
    counts.set(token, (counts.get(token) ?? 0) + 1);
  }
  return counts;
}

/**
 * Build the inverted-document-frequency table over the whole corpus.
 * Smoothed so a term appearing in every document still gets a non-zero weight
 * and an unseen query term does not divide by zero.
 */
function computeIdf(chunks) {
  const documentFrequency = new Map();

  for (const chunk of chunks) {
    for (const term of new Set(chunk.tokens)) {
      documentFrequency.set(term, (documentFrequency.get(term) ?? 0) + 1);
    }
  }

  const idf = new Map();
  for (const [term, df] of documentFrequency) {
    idf.set(term, Math.log((chunks.length + 1) / (df + 1)) + 1);
  }
  return idf;
}

/**
 * Project a token list into a sparse TF-IDF vector, L2-normalized.
 *
 * Normalizing here means cosine similarity later is just a dot product, and
 * long chunks do not outscore short ones purely by having more terms.
 */
function embed(tokens, idf) {
  const vector = new Map();
  const frequencies = termFrequencies(tokens);

  for (const [term, count] of frequencies) {
    const weight = idf.get(term);
    if (weight === undefined) continue; // term never seen in the corpus
    // Sublinear scaling: the tenth mention of a word says much less than the second.
    vector.set(term, (1 + Math.log(count)) * weight);
  }

  let magnitude = 0;
  for (const value of vector.values()) magnitude += value * value;
  magnitude = Math.sqrt(magnitude);
  if (magnitude === 0) return vector;

  for (const [term, value] of vector) vector.set(term, value / magnitude);
  return vector;
}

/** Cosine similarity of two L2-normalized sparse vectors. */
function cosineSimilarity(a, b) {
  // Iterate the smaller vector: the result is symmetric but the work is not.
  const [small, large] = a.size < b.size ? [a, b] : [b, a];
  let score = 0;
  for (const [term, value] of small) {
    const other = large.get(term);
    if (other !== undefined) score += value * other;
  }
  return score;
}

/**
 * Index a set of notes once so repeated queries do not re-tokenize the corpus.
 * Rebuild whenever notes change — at this corpus size that is microseconds.
 */
export function buildIndex(notes) {
  const chunks = notes.flatMap(chunkNote);
  const idf = computeIdf(chunks);

  return {
    idf,
    chunkCount: chunks.length,
    entries: chunks.map((chunk) => ({ ...chunk, vector: embed(chunk.tokens, idf) })),
  };
}

/**
 * Rank chunks against a query, keeping at most one chunk per note so a single
 * long note cannot crowd out every other result.
 */
export function search(index, query, limit = 4) {
  const queryTokens = tokenize(query);
  if (queryTokens.length === 0) return [];

  const queryVector = embed(queryTokens, index.idf);
  if (queryVector.size === 0) return [];

  const bestPerNote = new Map();

  for (const entry of index.entries) {
    const score = cosineSimilarity(queryVector, entry.vector);
    if (score <= 0) continue;

    const incumbent = bestPerNote.get(entry.noteId);
    if (!incumbent || score > incumbent.score) {
      bestPerNote.set(entry.noteId, {
        score,
        noteId: entry.noteId,
        noteTitle: entry.noteTitle,
        text: entry.text,
        // Which query terms actually fired — useful for explaining a match,
        // and the thing that makes a bad ranking debuggable.
        matchedTerms: [...new Set(queryTokens)].filter((term) => entry.vector.has(term)),
      });
    }
  }

  return [...bestPerNote.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
