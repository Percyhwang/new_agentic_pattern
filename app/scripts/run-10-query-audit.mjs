import dotenv from 'dotenv';

import { parseAgentQuery } from '../server/lib/intent.js';
import { evaluateAgentRequest } from '../server/lib/ageAgent.js';
import { GooglePlacesClient } from '../server/lib/placesAgent.js';

dotenv.config();

const apiKey = process.env.GOOGLE_PLACES_API_KEY;

if (!apiKey) {
  console.error('GOOGLE_PLACES_API_KEY is missing. Copy .env.example to .env and add the key.');
  process.exit(1);
}

const auditQueries = [
  '전주 객사 초밥 맛집 추천해줘',
  '강릉 교동 라멘 추천해줘',
  '세종 나성동 초밥 추천해줘',
  '제주 애월 태국 음식 추천해줘',
  '대구 동성로 치킨 맛집 추천해줘',
  '수원 영통 중국집 추천해줘',
  '부산 서면 인도 커리 맛집 추천해줘',
  '성수역 오마카세 추천해줘',
  '천안 불당 브런치 추천해줘',
  '울산 삼산 고깃집 추천해줘',
];

const client = new GooglePlacesClient(apiKey);
const rows = [];

for (const [index, query] of auditQueries.entries()) {
  try {
    const parsedGoal = parseAgentQuery(query);
    const result = await evaluateAgentRequest(client, query);

    rows.push({
      no: index + 1,
      query,
      location: parsedGoal.locationQuery,
      cuisine: parsedGoal.cuisineLabel,
      planner: result.parsedGoal.plannerMode,
      status: result.age.status,
      primary: result.age.candidate?.name ?? 'NONE',
      address: result.age.candidate?.address ?? 'NONE',
      top3: result.dashboard.candidateQueue
        .slice(0, 3)
        .map((item) => item.name)
        .join(' | '),
    });
  } catch (error) {
    rows.push({
      no: index + 1,
      query,
      location: 'N/A',
      cuisine: 'N/A',
      planner: 'error',
      status: 'error',
      primary: error instanceof Error ? error.message.slice(0, 60) : 'unknown error',
      address: 'N/A',
      top3: '',
    });
  }
}

console.table(rows);
