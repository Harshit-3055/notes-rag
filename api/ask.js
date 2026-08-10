import { askHandler } from './_lib/ask.js';

// Streaming answers can outlast Vercel's default budget; 60s is the Hobby cap.
export const config = { maxDuration: 60 };

export default askHandler;
