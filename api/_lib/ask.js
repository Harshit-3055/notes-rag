/**
 * Request handlers for the generation step, shared by both runtimes.
 *
 * Vercel serverless functions receive Node's `req`/`res` augmented with
 * `status()`/`json()` helpers — the same surface Express exposes. Writing the
 * handlers against that common subset means local dev (server/index.js) and
 * production (api/*.js) run identical code, so a bug can't hide in whichever
 * one you didn't test.
 */
import Anthropic from '@anthropic-ai/sdk';

const SYSTEM_PROMPT = `You answer questions using only the notes provided to you.

Ground every claim in the supplied notes and cite them inline by number, like [1] or [2].
If the notes do not contain enough information to answer, say so plainly and stop —
do not fall back on general knowledge or guess at what the notes might have meant.
Keep answers to a few sentences unless the question genuinely needs more.
Do not include internal or system XML tags in your response.`;

/**
 * Read the key at call time, not at module load. Serverless instances are
 * reused across invocations, so a value captured at import would persist even
 * after the environment changed.
 */
const getApiKey = () => process.env.ANTHROPIC_API_KEY;

/** Render retrieved chunks into a numbered block the model can cite against. */
function formatContext(sources) {
  return sources
    .map((source, i) => `[${i + 1}] From note "${source.noteTitle}":\n${source.text}`)
    .join('\n\n');
}

export function healthHandler(_req, res) {
  // The client calls this on load to decide whether to offer the ask feature.
  res.status(200).json({ generationAvailable: Boolean(getApiKey()) });
}

export async function askHandler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  // Vercel parses JSON bodies automatically; Express does it via middleware.
  // A string slips through when the content-type header is missing.
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body ?? {});
  const { question, sources } = body;

  if (typeof question !== 'string' || !question.trim()) {
    return res.status(400).json({ error: 'A question is required.' });
  }
  if (!Array.isArray(sources) || sources.length === 0) {
    return res.status(400).json({ error: 'No relevant notes were found to answer from.' });
  }
  if (!getApiKey()) {
    return res.status(503).json({
      error: 'Answer generation is not configured on this deployment. Search still works.',
    });
  }

  // Server-sent events: the answer streams token by token so the user sees
  // progress instead of a spinner.
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  // Without this some proxies buffer the whole response and defeat streaming.
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

  try {
    const client = new Anthropic();

    const stream = client.messages.stream({
      model: 'claude-opus-5',
      max_tokens: 4096,
      system: SYSTEM_PROMPT,
      // Low effort keeps latency down for short grounded answers. Thinking stays
      // on (the default on Opus 5) — disabling it can leak reasoning into the
      // visible response, and low effort already covers the cost concern.
      output_config: { effort: 'low' },
      messages: [
        {
          role: 'user',
          content: `Here are the notes most relevant to my question:\n\n${formatContext(
            sources,
          )}\n\nQuestion: ${question}`,
        },
      ],
    });

    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
        send('delta', { text: event.delta.text });
      }
    }

    const message = await stream.finalMessage();

    // Opus 5 can decline a request outright; that arrives as a normal 200 with
    // stop_reason "refusal", so it has to be checked rather than assumed.
    if (message.stop_reason === 'refusal') {
      send('error', { error: 'The model declined to answer this question.' });
    } else {
      send('done', { usage: message.usage });
    }
  } catch (error) {
    // Typed SDK errors let the user see something actionable instead of "500".
    let message = 'Something went wrong generating the answer.';
    if (error instanceof Anthropic.AuthenticationError) {
      message = 'The configured ANTHROPIC_API_KEY was rejected.';
    } else if (error instanceof Anthropic.RateLimitError) {
      message = 'Rate limited by the API — wait a moment and try again.';
    } else if (error instanceof Anthropic.APIError) {
      message = `API error (${error.status}): ${error.message}`;
    }
    console.error('[ask]', error);
    send('error', { error: message });
  } finally {
    res.end();
  }
}
