import { computeMaxCandidateDistance, parseAgentQuery } from './intent.js';
import { OpenAIQueryPlanner } from './llmPlanner.js';
import { formatPriceLevel, priceLevelRank } from './placesAgent.js';

const PRICE_ESTIMATE_BY_LEVEL = {
  1: 18000,
  2: 35000,
  3: 70000,
  4: 120000,
};

let cachedPlanner = null;
let cachedPlannerSignature = null;

function getQueryPlanner() {
  const apiKey = globalThis.process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    cachedPlanner = null;
    cachedPlannerSignature = null;
    return null;
  }

  const model = globalThis.process.env.OPENAI_MODEL?.trim() || 'gpt-5.4-mini';
  const signature = `${apiKey}:${model}`;

  if (!cachedPlanner || cachedPlannerSignature !== signature) {
    cachedPlanner = new OpenAIQueryPlanner(apiKey, model);
    cachedPlannerSignature = signature;
  }

  return cachedPlanner;
}

function uniqueStrings(values) {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

function mergeGoalWithPlanner(ruleGoal, plan) {
  const goal = {
    ...ruleGoal,
    plannerMode: 'rule+llm',
    plannerModel: plan.model,
    llmNotes: plan.notes,
  };

  if (plan.locationOverrideConfidence === 'medium' || plan.locationOverrideConfidence === 'high') {
    if (plan.locationQuery) {
      goal.locationQuery = plan.locationQuery;
      goal.locationShort = plan.locationQuery.split(',')[0].trim().toUpperCase();
      goal.maxCandidateDistanceKm = computeMaxCandidateDistance(plan.locationQuery);
    }
  }

  if (plan.cuisineOverrideConfidence === 'medium' || plan.cuisineOverrideConfidence === 'high') {
    if (plan.cuisineQueryPhrase) {
      goal.cuisineQueryPhrase = plan.cuisineQueryPhrase;
      goal.cuisineLabel = plan.cuisineQueryPhrase.toUpperCase();
    }
  }

  goal.cuisineNameHints = uniqueStrings([...goal.cuisineNameHints, ...plan.cuisineNameHints]).slice(0, 6);
  goal.searchQueryVariants = uniqueStrings(plan.searchQueryVariants).slice(0, 3);

  return goal;
}

async function buildGoal(query) {
  const ruleGoal = parseAgentQuery(query);
  const planner = getQueryPlanner();

  if (!planner) {
    return {
      ...ruleGoal,
      plannerMode: 'rule-only',
      plannerModel: null,
      llmNotes: [],
      searchQueryVariants: [],
    };
  }

  try {
    const plan = await planner.planRestaurantQuery(query, ruleGoal);
    return mergeGoalWithPlanner(ruleGoal, plan);
  } catch (error) {
    return {
      ...ruleGoal,
      plannerMode: 'rule+llm-fallback',
      plannerModel: planner.model,
      llmNotes: [error instanceof Error ? error.message : 'Unknown planner error'],
      searchQueryVariants: [],
    };
  }
}

function makeMetrics() {
  return {
    logicalDetailLookups: 0,
    verificationCalls: 0,
    handoffAttempts: 0,
    weightedCost: 0,
  };
}

function logPush(logs, message, tone = 'normal') {
  logs.push({ message, tone });
}

function computeBudgetInfo(details, goal) {
  const rank = priceLevelRank(details.priceLevel);

  if (rank === null) {
    if (goal.budgetValue === null) {
      return {
        status: 'pass',
        deltaPercent: 0,
        detail: 'PRICE UNKNOWN / HEURISTIC OK',
        progressPercent: 58,
      };
    }
    return {
      status: 'manual',
      deltaPercent: 0,
      detail: 'PRICE LEVEL UNKNOWN',
      progressPercent: 56,
    };
  }

  if (goal.budgetValue) {
    const estimate = PRICE_ESTIMATE_BY_LEVEL[rank] ?? goal.budgetValue;
    const deltaPercent = Math.round(((estimate - goal.budgetValue) / goal.budgetValue) * 100);
    if (estimate > goal.budgetValue) {
      return {
        status: 'fail',
        deltaPercent,
        detail: `+${deltaPercent}% VS BUDGET`,
        progressPercent: Math.min(100, 68 + Math.max(deltaPercent, 0)),
      };
    }
    return {
      status: 'pass',
      deltaPercent,
      detail: `${Math.abs(deltaPercent)}% UNDER LIMIT`,
      progressPercent: Math.max(24, 72 + deltaPercent),
    };
  }

  if (rank > goal.maxPriceLevel) {
    const deltaPercent = (rank - goal.maxPriceLevel) * 25;
    return {
      status: 'fail',
      deltaPercent,
      detail: `LV${rank} ABOVE PREFERENCE`,
      progressPercent: Math.min(100, 70 + deltaPercent),
    };
  }

  return {
    status: 'pass',
    deltaPercent: 0,
    detail: `${formatPriceLevel(details.priceLevel)} OK`,
    progressPercent: 62,
  };
}

function requiresImmediateOpenCheck(goal) {
  return /지금|현재|당장|바로|오늘\s*(점심|저녁|밤)?|영업\s*중|now|open now|currently|tonight/i.test(
    goal.originalQuery
  );
}

function evaluateCandidate(details, goal) {
  const hardFailures = [];
  const manualChecks = [];
  const gates = [];

  const pushGate = (id, status, detail) => gates.push({ id, status, detail });

  if (details.businessStatus === 'CLOSED_PERMANENTLY') {
    hardFailures.push('permanently closed');
    pushGate('business_status', 'fail', 'closed permanently');
  } else {
    pushGate('business_status', 'pass', 'business active');
  }

  if (details.openNow === false) {
    if (requiresImmediateOpenCheck(goal)) {
      hardFailures.push('currently closed');
      pushGate('open_now', 'fail', 'currently closed');
    } else {
      manualChecks.push('currently closed right now, but the query did not require an immediate visit');
      pushGate('open_now', 'manual', 'closed now / future visit may still work');
    }
  } else if (details.openNow === null) {
    manualChecks.push('opening status could not be verified from Google Places');
    pushGate('open_now', 'manual', 'opening status unknown');
  } else {
    pushGate('open_now', 'pass', 'open now');
  }

  const budget = computeBudgetInfo(details, goal);
  pushGate('budget_fit', budget.status, budget.detail);
  if (budget.status === 'fail') hardFailures.push('budget threshold exceeded');
  if (budget.status === 'manual') manualChecks.push('budget fit needs manual confirmation');

  if (goal.requiresReservable) {
    if (details.reservable === false) {
      hardFailures.push('not marked as reservable');
      pushGate('reservable', 'fail', 'no reservation signal');
    } else if (details.reservable === null) {
      manualChecks.push('reservation support is unknown and needs manual confirmation');
      pushGate('reservable', 'manual', 'reservation unknown');
    } else {
      pushGate('reservable', 'pass', 'reservable');
    }
  } else {
    pushGate('reservable', 'na', 'not required');
  }

  if (details.dineIn === false) {
    hardFailures.push('dine-in unavailable');
    pushGate('dine_in', 'fail', 'no dine-in support');
  } else {
    pushGate('dine_in', 'pass', details.dineIn === null ? 'restaurant assumed dine-in' : 'dine-in supported');
  }

  if (goal.partySize >= 4) {
    if (details.goodForGroups === false) {
      hardFailures.push('not marked as good for groups');
      pushGate('group_fit', 'fail', 'group fit rejected');
    } else if (details.goodForGroups === null) {
      manualChecks.push('group suitability is unknown and should be checked manually');
      pushGate('group_fit', 'manual', 'group fit unknown');
    } else {
      pushGate('group_fit', 'pass', 'group fit confirmed');
    }
  } else {
    pushGate('group_fit', 'na', 'not required');
  }

  if (goal.requiresVegetarianFood) {
    if (details.servesVegetarianFood === false) {
      hardFailures.push('no vegetarian support signal');
      pushGate('vegetarian', 'fail', 'vegetarian unsupported');
    } else if (details.servesVegetarianFood === null) {
      manualChecks.push('vegetarian support is unknown and needs manual confirmation');
      pushGate('vegetarian', 'manual', 'vegetarian unknown');
    } else {
      pushGate('vegetarian', 'pass', 'vegetarian support found');
    }
  } else {
    pushGate('vegetarian', 'na', 'not required');
  }

  if (goal.allergyFlags.length > 0) {
    manualChecks.push(`Google Places cannot directly verify ${goal.allergyFlags.map((item) => item.label).join(', ')}`);
    pushGate('allergy_manual', 'manual', 'chef confirmation required');
  } else {
    pushGate('allergy_manual', 'na', 'not required');
  }

  if (goal.privateRoomRequested) {
    manualChecks.push('private room availability is not guaranteed by Google Places and needs manual confirmation');
  }

  if (/내일|tomorrow|weekend|주말/i.test(goal.originalQuery)) {
    manualChecks.push(
      `query asks for ${goal.timePreference.label}, but Google Places opening status is real-time only`
    );
  }

  return {
    hardFailures,
    manualChecks,
    gates,
    budget,
  };
}

function decorateLogs(events) {
  const base = new Date();
  return events.slice(-8).map((event, index) => {
    const timestamp = new Date(base.getTime() + index * 3000);
    const time = timestamp.toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    return { ...event, time };
  });
}

async function runBaselineAgent(context) {
  const metrics = makeMetrics();
  const logs = [];
  const candidates = await context.getCandidates();

  logPush(logs, 'Trust raw Google Places ranking and attempt direct handoff first.');

  for (const candidate of candidates) {
    metrics.handoffAttempts += 1;
    metrics.weightedCost += 10;
    logPush(logs, `Attempt booking handoff for ${candidate.name} without assumption gating.`);
    metrics.logicalDetailLookups += 1;
    const details = await context.getDetails(candidate.placeId);
    const evaluation = evaluateCandidate(details, context.goal);

    if (evaluation.hardFailures.length > 0) {
      metrics.weightedCost += evaluation.hardFailures.length * 4;
      logPush(logs, `Late failure on ${candidate.name}: ${evaluation.hardFailures.join(', ')}.`, 'warning');
      continue;
    }

    if (evaluation.manualChecks.length > 0) {
      metrics.weightedCost += evaluation.manualChecks.length * 3;
      logPush(logs, `Manual gate remains for ${candidate.name}.`, 'warning');
    } else {
      logPush(logs, `${candidate.name} accepted without extra repair.`, 'success');
    }

    return {
      status: evaluation.manualChecks.length > 0 ? 'manual_confirmation_required' : 'ready_for_handoff',
      candidate: details,
      evaluation,
      logs: decorateLogs(logs),
      metrics,
    };
  }

  logPush(logs, 'Baseline could not find a stable candidate.', 'warning');
  return {
    status: 'failed',
    candidate: null,
    evaluation: null,
    logs: decorateLogs(logs),
    metrics,
  };
}

async function runAgeAgent(context) {
  const metrics = makeMetrics();
  const logs = [];
  const candidates = await context.getCandidates();

  const assumptions = [
    { id: 'open_now', label: 'operation', risk: 0.95 },
    { id: 'budget_fit', label: 'budget fit', risk: 0.85 },
    { id: 'reservable', label: 'reservation signal', risk: context.goal.requiresReservable ? 0.82 : 0.2 },
    { id: 'group_fit', label: 'group fit', risk: context.goal.partySize >= 4 ? 0.76 : 0.3 },
    {
      id: 'vegetarian',
      label: 'vegetarian support',
      risk: context.goal.requiresVegetarianFood ? 0.72 : 0.18,
    },
    {
      id: 'allergy_manual',
      label: 'allergy handling',
      risk: context.goal.allergyFlags.length > 0 ? 0.9 : 0.12,
    },
  ].sort((left, right) => right.risk - left.risk);

  logPush(logs, 'Extract assumptions, score risk, then verify before handoff.');

  candidateLoop: for (const candidate of candidates) {
    logPush(logs, `Targeting ${candidate.name} as current candidate.`);
    metrics.logicalDetailLookups += 1;
    const details = await context.getDetails(candidate.placeId);
    const evaluation = evaluateCandidate(details, context.goal);

    for (const assumption of assumptions) {
      metrics.verificationCalls += 1;
      metrics.weightedCost += 1;
      logPush(logs, `Verify ${assumption.label} for ${candidate.name} (risk ${assumption.risk.toFixed(2)}).`);

      const gate = evaluation.gates.find((item) => item.id === assumption.id);
      if (gate?.status === 'fail') {
        logPush(logs, `Contradiction found on ${candidate.name}: ${gate.detail}.`, 'warning');
        logPush(logs, 'Repair restaurant choice only.', 'warning');
        continue candidateLoop;
      }
    }

    logPush(logs, `${candidate.name} passed hard gates.`, 'success');
    metrics.handoffAttempts += 1;
    metrics.weightedCost += 5;
    logPush(logs, `Prepare booking handoff for ${candidate.name}.`, 'success');

    if (evaluation.manualChecks.length > 0) {
      metrics.weightedCost += evaluation.manualChecks.length * 2;
      logPush(logs, 'Manual confirmation is still required for unresolved assumptions.', 'warning');
    }

    return {
      status: evaluation.manualChecks.length > 0 ? 'manual_confirmation_required' : 'ready_for_handoff',
      candidate: details,
      evaluation,
      logs: decorateLogs(logs),
      metrics,
    };
  }

  logPush(logs, 'AGE could not find a stable candidate after local repairs.', 'warning');
  return {
    status: 'failed',
    candidate: null,
    evaluation: null,
    logs: decorateLogs(logs),
    metrics,
  };
}

function buildCandidateQueue(candidates) {
  return candidates.map((candidate, index) => ({
    rank: index + 1,
    name: candidate.name,
    address: candidate.address,
    rating: candidate.rating,
    priceLabel: formatPriceLevel(candidate.priceLevel),
  }));
}

function makeOperationCard(outcome) {
  if (!outcome.candidate || !outcome.evaluation) {
    return { label: 'operation', value: 'none', detail: 'repair loop', tone: 'warning' };
  }
  const gate = outcome.evaluation.gates.find((item) => item.id === 'open_now');
  if (gate?.status === 'pass') return { label: 'operation', value: 'open', detail: 'verified', tone: 'default' };
  if (gate?.status === 'manual') return { label: 'operation', value: 'check', detail: 'manual gate', tone: 'default' };
  return { label: 'operation', value: 'closed', detail: 'rejected', tone: 'warning' };
}

function makeGateScoreCard(outcome) {
  if (!outcome.evaluation) {
    return {
      label: 'gate score',
      filledSegments: 0,
      totalSegments: 8,
      detail: '0/8 stable',
    };
  }

  const gates = outcome.evaluation.gates;
  const filledSegments = gates.filter((gate) => gate.status === 'pass' || gate.status === 'na').length;
  return {
    label: 'gate score',
    filledSegments,
    totalSegments: 8,
    detail: `${filledSegments}/8 stable`,
  };
}

function makeDietCard(outcome, goal) {
  const fallback = {
    label: 'diet scan',
    nodes: [
      { position: 'top', text: `${goal.allergyPrimaryCode ?? 'SAFE'}: ?` },
      { position: 'right', text: 'VEG: ?' },
      { position: 'bottom', text: 'RSV: ?' },
      { position: 'left', text: 'GRP: ?' },
    ],
    detail: 'querying source...',
    checking: true,
  };

  if (!outcome.evaluation) return fallback;

  const gateValue = (id) => outcome.evaluation.gates.find((item) => item.id === id)?.status ?? 'manual';
  const toToken = (status) => (status === 'pass' ? 'OK' : status === 'fail' ? 'NO' : status === 'na' ? 'NA' : '?');

  const nodes = [
    { position: 'top', text: `${goal.allergyPrimaryCode ?? 'SAFE'}: ${toToken(gateValue('allergy_manual'))}` },
    { position: 'right', text: `VEG: ${toToken(gateValue('vegetarian'))}` },
    { position: 'bottom', text: `RSV: ${toToken(gateValue('reservable'))}` },
    { position: 'left', text: `GRP: ${toToken(gateValue('group_fit'))}` },
  ];

  const checking = outcome.evaluation.manualChecks.length > 0;
  return {
    label: 'diet scan',
    nodes,
    detail: checking ? 'manual gate active' : 'auto clear',
    checking,
  };
}

function makeBudgetCard(outcome) {
  const budget = outcome.evaluation?.budget;
  if (!budget) {
    return {
      label: 'budget variance',
      progressPercent: 32,
      detail: 'no candidate',
      tone: 'warning',
    };
  }

  return {
    label: 'budget variance',
    progressPercent: budget.progressPercent,
    detail: budget.detail,
    tone: budget.status === 'fail' ? 'warning' : 'default',
  };
}

function buildDashboard(goal, candidates, ageOutcome, baselineOutcome) {
  const activeCandidate = ageOutcome.candidate;
  const manualCount = ageOutcome.evaluation?.manualChecks.length ?? 0;
  const handoffSaved = baselineOutcome.metrics.handoffAttempts - ageOutcome.metrics.handoffAttempts;
  const costSaved = baselineOutcome.metrics.weightedCost - ageOutcome.metrics.weightedCost;

  return {
    statusLabel:
      ageOutcome.status === 'ready_for_handoff'
        ? 'READY FOR HANDOFF'
        : ageOutcome.status === 'manual_confirmation_required'
          ? 'MANUAL GATE'
          : 'REPAIR LOOP',
    hero: {
      title: (activeCandidate?.name ?? 'NO STABLE MATCH').toUpperCase(),
      subtitle: `${goal.cuisineLabel} / ${goal.locationShort}`,
      badge:
        ageOutcome.status === 'ready_for_handoff'
          ? `AGE WIN ${handoffSaved > 0 ? `-${handoffSaved} HANDOFF` : 'LOCK'}`
          : manualCount > 0
            ? `MANUAL ${manualCount}X`
            : 'REPAIR LOOP',
      attributes: [
        { label: goal.budgetOctagonLabel, active: false },
        { label: goal.timeOctagonLabel, active: false },
        { label: `${goal.partySize} PPL`, active: true },
        { label: goal.dietaryOctagonLabel, active: manualCount > 0 },
      ],
      mapsUri: activeCandidate?.googleMapsUri ?? null,
      websiteUri: activeCandidate?.websiteUri ?? null,
      address: activeCandidate?.address ?? 'No stable candidate yet.',
      rating: activeCandidate?.rating ?? null,
      priceLabel: activeCandidate ? formatPriceLevel(activeCandidate.priceLevel) : 'unknown',
    },
    cards: {
      operation: makeOperationCard(ageOutcome),
      gateScore: makeGateScoreCard(ageOutcome),
      diet: makeDietCard(ageOutcome, goal),
      budget: makeBudgetCard(ageOutcome),
    },
    logs: ageOutcome.logs,
    manualChecks: ageOutcome.evaluation?.manualChecks ?? [],
    comparison: {
      handoffSaved,
      costSaved,
      baselineCost: baselineOutcome.metrics.weightedCost,
      ageCost: ageOutcome.metrics.weightedCost,
    },
    candidateQueue: buildCandidateQueue(candidates),
  };
}

export async function evaluateAgentRequest(client, query) {
  const goal = await buildGoal(query);
  const networkStats = { searchCalls: 0, detailsCalls: 0 };
  let cachedCandidates = null;
  const detailsCache = new Map();

  const context = {
    goal,
    async getCandidates() {
      if (!cachedCandidates) {
        cachedCandidates = await client.searchCandidates(goal, networkStats);
      }
      return cachedCandidates;
    },
    async getDetails(placeId) {
      if (!detailsCache.has(placeId)) {
        detailsCache.set(placeId, await client.fetchDetails(placeId, networkStats));
      }
      return detailsCache.get(placeId);
    },
  };

  const baselineOutcome = await runBaselineAgent(context);
  const ageOutcome = await runAgeAgent(context);
  const candidates = await context.getCandidates();

  return {
    query,
    parsedGoal: goal,
    baseline: baselineOutcome,
    age: ageOutcome,
    networkStats,
    dashboard: buildDashboard(goal, candidates, ageOutcome, baselineOutcome),
  };
}
