/**
 * Local development server.
 *
 * In production these routes run as Vercel serverless functions (see api/).
 * This wraps the exact same handlers in Express so `npm run dev` behaves like
 * the deployed app, and the Anthropic key stays in a server process either way.
 */
import 'dotenv/config';
import express from 'express';
import { askHandler, healthHandler } from '../api/_lib/ask.js';

const app = express();
app.use(express.json({ limit: '1mb' }));

const PORT = process.env.PORT || 8787;

// `all` rather than `get`/`post` so a wrong-method request reaches the handler
// and gets the same 405 it would on Vercel, instead of an Express 404.
app.all('/api/health', healthHandler);
app.all('/api/ask', askHandler);

app.listen(PORT, () => {
  console.log(`API server on http://localhost:${PORT}`);
  if (!process.env.ANTHROPIC_API_KEY) {
    console.log('No ANTHROPIC_API_KEY found — search works, answers are disabled.');
  }
});
