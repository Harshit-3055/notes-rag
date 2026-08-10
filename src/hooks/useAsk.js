import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Drives the generation half of the pipeline: posts a question plus its
 * retrieved context to the server and consumes the streamed answer.
 */
export function useAsk() {
  const [answer, setAnswer] = useState('');
  const [status, setStatus] = useState('idle'); // idle | streaming | done | error
  const [error, setError] = useState(null);
  const [generationAvailable, setGenerationAvailable] = useState(null);
  const abortRef = useRef(null);

  // Ask the server whether it holds an API key, so the UI can say up front that
  // answers are disabled rather than failing at the moment the user asks.
  useEffect(() => {
    let cancelled = false;
    fetch('/api/health')
      .then((response) => response.json())
      .then((data) => {
        if (!cancelled) setGenerationAvailable(Boolean(data.generationAvailable));
      })
      .catch(() => {
        if (!cancelled) setGenerationAvailable(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setAnswer('');
    setStatus('idle');
    setError(null);
  }, []);

  const ask = useCallback(async (question, sources) => {
    // A second question supersedes the first; drop the in-flight request.
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setAnswer('');
    setError(null);
    setStatus('streaming');

    try {
      const response = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, sources }),
        signal: controller.signal,
      });

      // Errors before the stream opens come back as ordinary JSON.
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error ?? `Request failed (${response.status}).`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        // SSE frames are separated by a blank line. Anything after the last
        // separator is a partial frame and stays buffered for the next read.
        const frames = buffer.split('\n\n');
        buffer = frames.pop() ?? '';

        for (const frame of frames) {
          const eventLine = frame.split('\n').find((line) => line.startsWith('event: '));
          const dataLine = frame.split('\n').find((line) => line.startsWith('data: '));
          if (!eventLine || !dataLine) continue;

          const event = eventLine.slice(7);
          const payload = JSON.parse(dataLine.slice(6));

          if (event === 'delta') {
            setAnswer((current) => current + payload.text);
          } else if (event === 'error') {
            throw new Error(payload.error);
          }
        }
      }

      setStatus('done');
    } catch (caught) {
      if (caught.name === 'AbortError') return; // superseded, not a failure
      setError(caught.message);
      setStatus('error');
    }
  }, []);

  return { ask, reset, answer, status, error, generationAvailable };
}
