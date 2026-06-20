import dotenv from 'dotenv';

import { exampleQueries } from '../shared/exampleQueries.js';
import { evaluateAgentRequest } from '../server/lib/ageAgent.js';
import { GooglePlacesClient } from '../server/lib/placesAgent.js';

dotenv.config();

const apiKey = process.env.GOOGLE_PLACES_API_KEY;

if (!apiKey) {
  console.error('GOOGLE_PLACES_API_KEY is missing. Copy .env.example to .env and add the key.');
  process.exit(1);
}

const client = new GooglePlacesClient(apiKey);
const rows = [];

for (const [index, query] of exampleQueries.entries()) {
  try {
    const result = await evaluateAgentRequest(client, query);
    rows.push({
      no: index + 1,
      status: result.age.status,
      location: result.parsedGoal.locationShort,
      candidate: result.age.candidate?.name ?? 'NONE',
      manual: result.dashboard.manualChecks.length,
      saved: result.dashboard.comparison.costSaved,
    });
  } catch (error) {
    rows.push({
      no: index + 1,
      status: 'error',
      location: 'N/A',
      candidate: error instanceof Error ? error.message.slice(0, 32) : 'unknown',
      manual: 0,
      saved: 0,
    });
  }
}

console.table(rows);
