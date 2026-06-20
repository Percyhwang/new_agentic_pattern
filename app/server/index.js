import dotenv from 'dotenv';
import express from 'express';

import { exampleQueries } from '../shared/exampleQueries.js';
import { evaluateAgentRequest } from './lib/ageAgent.js';
import { GooglePlacesClient, GooglePlacesRequestError } from './lib/placesAgent.js';

dotenv.config();

const apiKey = globalThis.process.env.GOOGLE_PLACES_API_KEY;

if (!apiKey) {
  console.error('GOOGLE_PLACES_API_KEY is missing. Copy .env.example to .env and add the key.');
  globalThis.process.exit(1);
}

const app = express();
const client = new GooglePlacesClient(apiKey);

app.use(express.json());

app.get('/api/examples', (_request, response) => {
  response.json({ examples: exampleQueries });
});

app.get('/api/health', (_request, response) => {
  response.json({ ok: true });
});

app.post('/api/agent/evaluate', async (request, response) => {
  const query = String(request.body?.query ?? '').trim();

  if (!query) {
    response.status(400).json({ error: 'query is required' });
    return;
  }

  try {
    const payload = await evaluateAgentRequest(client, query);
    response.json(payload);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    if (error instanceof GooglePlacesRequestError) {
      response.status(502).json({ error: message });
      return;
    }
    response.status(500).json({ error: message });
  }
});

const port = Number.parseInt(globalThis.process.env.PORT ?? '8787', 10);
app.listen(port, () => {
  console.log(`AGE API listening on http://localhost:${port}`);
});
