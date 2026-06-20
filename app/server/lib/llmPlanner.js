const OPENAI_RESPONSES_URL = 'https://api.openai.com/v1/responses';

const QUERY_PLAN_SCHEMA = {
  type: 'object',
  properties: {
    location_query: { type: 'string' },
    location_override_confidence: {
      type: 'string',
      enum: ['none', 'low', 'medium', 'high'],
    },
    cuisine_query_phrase: { type: 'string' },
    cuisine_override_confidence: {
      type: 'string',
      enum: ['none', 'low', 'medium', 'high'],
    },
    cuisine_name_hints: {
      type: 'array',
      items: { type: 'string' },
    },
    search_query_variants: {
      type: 'array',
      items: { type: 'string' },
    },
    notes: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: [
    'location_query',
    'location_override_confidence',
    'cuisine_query_phrase',
    'cuisine_override_confidence',
    'cuisine_name_hints',
    'search_query_variants',
    'notes',
  ],
  additionalProperties: false,
};

export class OpenAIPlannerError extends Error {}

function uniqueStrings(values) {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

function extractOutputText(payload) {
  if (typeof payload.output_text === 'string' && payload.output_text.trim()) {
    return payload.output_text.trim();
  }

  const message = payload.output?.find((item) => item.type === 'message');
  const textPart = message?.content?.find((item) => item.type === 'output_text');

  return textPart?.text?.trim() ?? '';
}

export class OpenAIQueryPlanner {
  constructor(apiKey, model = 'gpt-5.4-mini') {
    this.apiKey = apiKey;
    this.model = model;
  }

  async planRestaurantQuery(query, ruleGoal) {
    const response = await fetch(OPENAI_RESPONSES_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        store: false,
        input: [
          {
            role: 'system',
            content:
              'You are a search-planning assistant for a restaurant recommendation agent that uses Google Places. Return only JSON that matches the schema. Improve the search-ready location and cuisine phrase when the rule parser is too generic or wrong. If a Korean neighborhood or commercial district obviously belongs to a well-known city, you may expand it, such as "제주 애월", "대구 동성로", or "세종 나성동". If it is ambiguous, keep it as written. Keep cuisine phrases concise and close to the user wording. Provide 1 to 3 complete Google Places text-search queries, each containing both cuisine and location. Do not invent budget, reservation, or dietary constraints.',
          },
          {
            role: 'user',
            content: JSON.stringify(
              {
                user_query: query,
                rule_parser_snapshot: {
                  location_query: ruleGoal.locationQuery,
                  cuisine_search: ruleGoal.cuisineSearch,
                  cuisine_query_phrase: ruleGoal.cuisineQueryPhrase,
                  party_size: ruleGoal.partySize,
                  requires_reservable: ruleGoal.requiresReservable,
                  requires_vegetarian_food: ruleGoal.requiresVegetarianFood,
                },
              },
              null,
              2
            ),
          },
        ],
        text: {
          format: {
            type: 'json_schema',
            name: 'restaurant_query_plan',
            strict: true,
            schema: QUERY_PLAN_SCHEMA,
          },
        },
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      throw new OpenAIPlannerError(`OpenAI Responses API ${response.status}: ${detail}`);
    }

    const payload = await response.json();
    const outputText = extractOutputText(payload);

    if (!outputText) {
      throw new OpenAIPlannerError('OpenAI planner returned an empty response.');
    }

    const parsed = JSON.parse(outputText);

    return {
      locationQuery: parsed.location_query?.trim() ?? '',
      locationOverrideConfidence: parsed.location_override_confidence ?? 'none',
      cuisineQueryPhrase: parsed.cuisine_query_phrase?.trim() ?? '',
      cuisineOverrideConfidence: parsed.cuisine_override_confidence ?? 'none',
      cuisineNameHints: uniqueStrings(parsed.cuisine_name_hints ?? []),
      searchQueryVariants: uniqueStrings(parsed.search_query_variants ?? []).slice(0, 3),
      notes: uniqueStrings(parsed.notes ?? []).slice(0, 3),
      model: this.model,
    };
  }
}
