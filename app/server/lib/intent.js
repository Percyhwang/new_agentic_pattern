const DEFAULT_LOCATION = 'Seongsu Station, Seoul';

const LOCATION_ALIASES = {
  전북대: '전북대학교',
  전남대: '전남대학교',
  경북대: '경북대학교',
  부산대: '부산대학교',
  충남대: '충남대학교',
  충북대: '충북대학교',
  강원대: '강원대학교',
  강남: '강남역, Seoul',
  강남역: '강남역, Seoul',
  합정: '합정역, Seoul',
  합정역: '합정역, Seoul',
  망원: '망원역, Seoul',
  망원역: '망원역, Seoul',
  상수: '상수역, Seoul',
  상수역: '상수역, Seoul',
  성수: '성수역, Seoul',
  성수역: '성수역, Seoul',
  잠실: '잠실역, Seoul',
  잠실역: '잠실역, Seoul',
  신촌: '신촌역, Seoul',
  신촌역: '신촌역, Seoul',
  연남: '연남동, Seoul',
  을지로: '을지로입구역, Seoul',
  을지로입구: '을지로입구역, Seoul',
  을지로입구역: '을지로입구역, Seoul',
  종로3가: '종로3가, Seoul',
  이태원: '이태원, Seoul',
  서촌: '서촌, Seoul',
  여의도: '여의도, Seoul',
  판교: '판교역, Seongnam',
  판교역: '판교역, Seongnam',
  역삼: '역삼역, Seoul',
  역삼역: '역삼역, Seoul',
  선릉: '선릉역, Seoul',
  선릉역: '선릉역, Seoul',
  객사: '전주 객사',
  전주객사: '전주 객사',
  성안길: '청주 성안길',
  상무지구: '광주 상무지구',
  영일대: '포항 영일대',
  수성못: '대구 수성못',
  유성온천역: '대전 유성온천역',
  서면: '서면, Busan',
  해운대: '해운대, Busan',
  광안리: '광안리, Busan',
  코엑스: 'COEX, Seoul',
  홍대입구: '홍대입구역, Seoul',
  홍대입구역: '홍대입구역, Seoul',
  성신여대입구역: '성신여대입구역, Seoul',
  성신여대: '성신여대입구역, Seoul',
  건대입구: '건대입구역, Seoul',
  건대입구역: '건대입구역, Seoul',
  건대: '건국대학교 서울캠퍼스',
  홍대: '홍익대학교 서울캠퍼스',
  이대: '이화여자대학교',
  한양대: '한양대학교 서울캠퍼스',
  성대: '성균관대학교 서울캠퍼스',
  노원역: '노원역, Seoul',
  군자역: '군자역, Seoul',
  상봉역: '상봉역, Seoul',
  마포구청역: '마포구청역, Seoul',
  평택역: '평택동, Pyeongtaek',
  철산역: '철산동, Gwangmyeong',
  웨스턴돔: '장항동 웨스턴돔',
  광교: '수원 광교',
  혁신도시: '전북혁신도시',
  전주혁신도시: '전북혁신도시',
};

const LOCATION_NOISE_WORDS = new Set([
  '맛있는',
  '가성비',
  '저렴한',
  '비싼',
  '조용한',
  '늦게까지',
  '늦은',
  '오늘',
  '내일',
  '주말',
  '점심',
  '저녁',
  '아침',
  '브런치',
  '혼밥',
  '혼자',
  '데이트',
  '회식',
  '가족',
  '친구',
  '추천',
  '추천해줘',
  '찾아줘',
  '알려줘',
  '예약',
  '맛집',
  '식당',
  '음식점',
  '카페',
  'restaurant',
  'cafe',
  'for',
  'with',
  'under',
]);

const CUISINE_KEYWORDS = [
  {
    terms: ['라멘', 'ramen'],
    search: 'ramen',
    label: 'ramen',
    queryPhrase: 'ramen restaurant',
    nameHints: ['라멘', 'ramen'],
    negativeNameHints: [],
    exactTypes: ['ramen_restaurant'],
    broadTypes: ['japanese_restaurant', 'noodle_shop'],
    strictMatch: true,
    requireExactOrNameMatch: true,
    includedType: 'ramen_restaurant',
  },
  {
    terms: ['중국집', '중식', '중국요리', 'chinese'],
    search: 'chinese',
    label: 'chinese',
    queryPhrase: 'chinese restaurant',
    nameHints: ['중국집', '중국', '중식', '중화', 'chinese', '짜장', '짬뽕', '반점'],
    negativeNameHints: ['마라탕', '마라샹궈', '훠궈'],
    exactTypes: ['chinese_restaurant'],
    broadTypes: ['chinese_noodle_restaurant'],
    strictMatch: true,
    requireExactOrNameMatch: false,
    includedType: 'chinese_restaurant',
  },
  {
    terms: ['짜장면', '짬뽕'],
    search: 'chinese noodle',
    label: 'chinese noodle',
    queryPhrase: 'chinese noodle restaurant',
    nameHints: ['짜장', '짬뽕', '우동', '중식', '중국', '반점'],
    negativeNameHints: ['마라탕', '마라샹궈', '훠궈'],
    exactTypes: ['chinese_noodle_restaurant'],
    broadTypes: ['chinese_restaurant'],
    strictMatch: true,
    requireExactOrNameMatch: false,
    includedType: null,
  },
  {
    terms: ['마라탕', '훠궈', 'hot pot'],
    search: 'hot pot',
    label: 'hot pot',
    queryPhrase: 'hot pot restaurant',
    nameHints: ['마라', '훠궈', 'hot pot'],
    negativeNameHints: [],
    exactTypes: ['hot_pot_restaurant'],
    broadTypes: ['chinese_restaurant'],
    strictMatch: true,
    requireExactOrNameMatch: false,
    includedType: 'hot_pot_restaurant',
  },
  {
    terms: ['딤섬', 'dim sum'],
    search: 'dim sum',
    label: 'dim sum',
    queryPhrase: 'dim sum restaurant',
    nameHints: ['딤섬', 'dim sum'],
    negativeNameHints: [],
    exactTypes: ['dim_sum_restaurant'],
    broadTypes: ['chinese_restaurant'],
    strictMatch: true,
    requireExactOrNameMatch: false,
    includedType: 'dim_sum_restaurant',
  },
  {
    terms: ['오마카세', 'omakase'],
    search: 'omakase',
    label: 'omakase',
    queryPhrase: 'omakase restaurant',
    nameHints: ['오마카세', 'omakase'],
    negativeNameHints: [],
    exactTypes: ['sushi_restaurant'],
    broadTypes: ['japanese_restaurant'],
    strictMatch: true,
    requireExactOrNameMatch: true,
    includedType: 'sushi_restaurant',
    mustMatchNameHint: true,
  },
  {
    terms: ['초밥', '스시', 'sushi', '회전초밥'],
    search: 'sushi',
    label: 'sushi',
    queryPhrase: 'sushi restaurant',
    nameHints: ['초밥', '스시', 'sushi', '오마카세'],
    negativeNameHints: [],
    exactTypes: ['sushi_restaurant'],
    broadTypes: ['japanese_restaurant'],
    strictMatch: true,
    requireExactOrNameMatch: true,
    includedType: 'sushi_restaurant',
  },
  {
    terms: ['일식', 'japanese'],
    search: 'japanese',
    label: 'japanese',
    queryPhrase: 'japanese restaurant',
    nameHints: ['일식', 'japanese', '스시', '초밥', '우동', '라멘', '돈카츠'],
    negativeNameHints: [],
    exactTypes: ['japanese_restaurant'],
    broadTypes: ['sushi_restaurant', 'ramen_restaurant', 'tonkatsu_restaurant'],
    strictMatch: true,
    requireExactOrNameMatch: false,
    includedType: 'japanese_restaurant',
  },
  {
    terms: ['돈카츠', '돈까스', 'tonkatsu'],
    search: 'tonkatsu',
    label: 'tonkatsu',
    queryPhrase: 'tonkatsu restaurant',
    nameHints: ['돈카츠', '돈까스', 'tonkatsu'],
    negativeNameHints: [],
    exactTypes: ['tonkatsu_restaurant'],
    broadTypes: ['japanese_restaurant'],
    strictMatch: true,
    requireExactOrNameMatch: false,
    includedType: 'tonkatsu_restaurant',
  },
  {
    terms: ['우동', '냉모밀', '모밀', 'noodle'],
    search: 'noodle',
    label: 'noodle',
    queryPhrase: 'noodle shop',
    nameHints: ['우동', '모밀', 'noodle', '면'],
    negativeNameHints: [],
    exactTypes: ['noodle_shop'],
    broadTypes: ['japanese_restaurant', 'ramen_restaurant'],
    strictMatch: true,
    requireExactOrNameMatch: false,
    includedType: 'noodle_shop',
  },
  {
    terms: ['이탈리안', 'italian', '파스타'],
    search: 'italian',
    label: 'italian',
    queryPhrase: 'italian restaurant',
    nameHints: ['이탈리안', 'italian', '파스타'],
    negativeNameHints: [],
    exactTypes: ['italian_restaurant'],
    broadTypes: ['pizza_restaurant'],
    strictMatch: true,
    requireExactOrNameMatch: false,
    includedType: 'italian_restaurant',
  },
  {
    terms: ['피자', 'pizza'],
    search: 'pizza',
    label: 'pizza',
    queryPhrase: 'pizza restaurant',
    nameHints: ['피자', 'pizza'],
    negativeNameHints: [],
    exactTypes: ['pizza_restaurant'],
    broadTypes: ['italian_restaurant'],
    strictMatch: true,
    requireExactOrNameMatch: false,
    includedType: 'pizza_restaurant',
  },
  {
    terms: ['한식', 'korean'],
    search: 'korean',
    label: 'korean',
    queryPhrase: 'korean restaurant',
    nameHints: ['한식', 'korean', '백반', '찌개', '국밥'],
    negativeNameHints: [],
    exactTypes: ['korean_restaurant'],
    broadTypes: ['korean_barbecue_restaurant'],
    strictMatch: true,
    requireExactOrNameMatch: false,
    includedType: 'korean_restaurant',
  },
  {
    terms: ['닭갈비'],
    search: 'dakgalbi',
    label: 'dakgalbi',
    queryPhrase: '닭갈비',
    nameHints: ['닭갈비', 'dakgalbi'],
    negativeNameHints: [],
    exactTypes: ['korean_restaurant', 'korean_barbecue_restaurant'],
    broadTypes: ['korean_restaurant'],
    strictMatch: true,
    requireExactOrNameMatch: true,
    includedType: 'korean_restaurant',
    mustMatchNameHint: true,
  },
  {
    terms: ['고깃집', '삼겹살', '갈비', '바베큐'],
    search: 'korean barbecue',
    label: 'korean barbecue',
    queryPhrase: 'korean barbecue restaurant',
    nameHints: ['삼겹살', '갈비', '바베큐', 'bbq', '고기'],
    negativeNameHints: [],
    exactTypes: ['korean_barbecue_restaurant'],
    broadTypes: ['korean_restaurant'],
    strictMatch: true,
    requireExactOrNameMatch: false,
    includedType: 'korean_barbecue_restaurant',
  },
  {
    terms: ['흑돼지', 'black pork'],
    search: 'black pork',
    label: 'black pork',
    queryPhrase: '흑돼지',
    nameHints: ['흑돼지', 'black pork'],
    negativeNameHints: [],
    exactTypes: ['korean_barbecue_restaurant', 'korean_restaurant'],
    broadTypes: ['korean_restaurant'],
    strictMatch: true,
    requireExactOrNameMatch: true,
    includedType: 'korean_barbecue_restaurant',
    mustMatchNameHint: true,
  },
  {
    terms: ['국밥', '설렁탕', '순대국', '해장국'],
    search: 'korean soup',
    label: 'korean soup',
    queryPhrase: 'korean restaurant',
    nameHints: ['국밥', '설렁탕', '순대국', '해장국', '탕'],
    negativeNameHints: [],
    exactTypes: ['korean_restaurant'],
    broadTypes: ['soup_restaurant'],
    strictMatch: true,
    requireExactOrNameMatch: true,
    includedType: 'korean_restaurant',
  },
  {
    terms: ['분식', '떡볶이', '김밥', '튀김'],
    search: 'snack bar',
    label: 'snack bar',
    queryPhrase: 'snack bar restaurant',
    nameHints: ['분식', '떡볶이', '김밥', '튀김'],
    negativeNameHints: [],
    exactTypes: ['snack_bar'],
    broadTypes: ['korean_restaurant'],
    strictMatch: true,
    requireExactOrNameMatch: true,
    includedType: 'snack_bar',
  },
  {
    terms: ['치킨', 'fried chicken'],
    search: 'chicken',
    label: 'chicken',
    queryPhrase: 'chicken restaurant',
    nameHints: ['치킨', 'fried chicken', 'chicken', '통닭'],
    negativeNameHints: ['찜닭', '닭갈비', '삼계탕', '백숙', '닭발'],
    exactTypes: ['chicken_restaurant', 'chicken_wings_restaurant'],
    broadTypes: ['korean_restaurant', 'fast_food_restaurant'],
    strictMatch: true,
    requireExactOrNameMatch: true,
    includedType: 'chicken_restaurant',
  },
  {
    terms: ['버거', '햄버거', 'burger'],
    search: 'burger',
    label: 'burger',
    queryPhrase: 'hamburger restaurant',
    nameHints: ['버거', '햄버거', 'burger'],
    negativeNameHints: ['버거킹', 'burger king', '맥도날드', 'mcdonald', '롯데리아', '맘스터치'],
    exactTypes: ['hamburger_restaurant'],
    broadTypes: ['fast_food_restaurant'],
    strictMatch: true,
    requireExactOrNameMatch: false,
    includedType: 'hamburger_restaurant',
  },
  {
    terms: ['태국', 'thai'],
    search: 'thai',
    label: 'thai',
    queryPhrase: 'thai restaurant',
    nameHints: ['태국', 'thai'],
    negativeNameHints: [],
    exactTypes: ['thai_restaurant'],
    broadTypes: [],
    strictMatch: true,
    requireExactOrNameMatch: false,
    includedType: 'thai_restaurant',
  },
  {
    terms: ['멕시칸', 'mexican'],
    search: 'mexican',
    label: 'mexican',
    queryPhrase: 'mexican restaurant',
    nameHints: ['멕시칸', 'mexican', '타코', 'taco'],
    negativeNameHints: [],
    exactTypes: ['mexican_restaurant'],
    broadTypes: [],
    strictMatch: true,
    requireExactOrNameMatch: false,
    includedType: 'mexican_restaurant',
  },
  {
    terms: ['해산물', 'seafood'],
    search: 'seafood',
    label: 'seafood',
    queryPhrase: 'seafood restaurant',
    nameHints: ['해산물', 'seafood', '횟집'],
    negativeNameHints: [],
    exactTypes: ['seafood_restaurant'],
    broadTypes: [],
    strictMatch: true,
    requireExactOrNameMatch: false,
    includedType: 'seafood_restaurant',
  },
  {
    terms: ['쌀국수', 'pho', '베트남', 'vietnamese'],
    search: 'vietnamese',
    label: 'vietnamese',
    queryPhrase: 'vietnamese restaurant',
    nameHints: ['쌀국수', 'pho', '베트남', 'vietnamese'],
    negativeNameHints: [],
    exactTypes: ['vietnamese_restaurant'],
    broadTypes: [],
    strictMatch: true,
    requireExactOrNameMatch: false,
    includedType: 'vietnamese_restaurant',
  },
  {
    terms: ['인도', '커리', '카레', 'indian', 'curry'],
    search: 'indian',
    label: 'indian',
    queryPhrase: 'indian restaurant',
    nameHints: ['인도', '커리', '카레', 'indian', 'curry'],
    negativeNameHints: [],
    exactTypes: ['indian_restaurant'],
    broadTypes: [],
    strictMatch: true,
    requireExactOrNameMatch: false,
    includedType: 'indian_restaurant',
  },
  {
    terms: ['브런치', 'brunch'],
    search: 'brunch',
    label: 'brunch',
    queryPhrase: 'brunch restaurant',
    nameHints: ['브런치', 'brunch'],
    negativeNameHints: ['돈까스', '호떡', '국밥', '치킨', '스터디카페'],
    exactTypes: ['brunch_restaurant'],
    broadTypes: ['cafe'],
    strictMatch: true,
    requireExactOrNameMatch: true,
    includedType: 'brunch_restaurant',
  },
  {
    terms: ['카페', 'cafe'],
    search: 'cafe',
    label: 'cafe',
    queryPhrase: 'cafe',
    nameHints: ['카페', 'cafe', 'coffee'],
    negativeNameHints: ['스터디카페', 'study cafe', '독서실', 'study room'],
    exactTypes: ['cafe'],
    broadTypes: ['coffee_shop'],
    strictMatch: true,
    requireExactOrNameMatch: false,
    includedType: 'cafe',
  },
];

const ALLERGY_KEYWORDS = [
  { terms: ['땅콩', 'peanut'], code: 'PEANUT', label: 'peanut-free' },
  { terms: ['견과', 'nut'], code: 'NUT', label: 'nut-free' },
  { terms: ['갑각류', 'shellfish'], code: 'SHELL', label: 'shellfish-free' },
  { terms: ['글루텐', 'gluten'], code: 'GLUTEN', label: 'gluten-aware' },
  { terms: ['대두', 'soy'], code: 'SOY', label: 'soy-aware' },
  { terms: ['유제품', 'dairy'], code: 'DAIRY', label: 'dairy-aware' },
  { terms: ['계란', 'egg'], code: 'EGG', label: 'egg-aware' },
];

const PRICE_LEVEL_LABELS = {
  1: 'budget',
  2: 'moderate',
  3: 'elevated',
  4: 'premium',
};

function cleanText(query) {
  return query.replace(/\s+/g, ' ').trim();
}

function unique(items) {
  return [...new Set(items)];
}

function extractPartySize(text) {
  const patterns = [
    /(\d+)\s*(?:명|인|people|persons|guests|ppl)\b/i,
    /for\s+(\d+)\b/i,
    /party of\s+(\d+)\b/i,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      return Number.parseInt(match[1], 10);
    }
  }

  return 2;
}

function extractBudgetValue(text) {
  const normalized = text.replace(/,/g, '');

  let match = normalized.match(/(\d+)\s*만\s*(\d+)\s*천\s*원/i);
  if (match) {
    return Number.parseInt(match[1], 10) * 10000 + Number.parseInt(match[2], 10) * 1000;
  }

  match = normalized.match(/(\d+)\s*만원/i);
  if (match) {
    return Number.parseInt(match[1], 10) * 10000;
  }

  match = normalized.match(/(\d{4,6})\s*원/i);
  if (match) {
    return Number.parseInt(match[1], 10);
  }

  match = normalized.match(/\$(\d+)/i);
  if (match) {
    return Number.parseInt(match[1], 10) * 1350;
  }

  match = normalized.match(/under\s+(\d+)\s*(?:usd|dollars?|bucks)?/i);
  if (match) {
    return Number.parseInt(match[1], 10) * 1350;
  }

  return null;
}

function priceLevelFromBudget(budgetValue, text) {
  if (budgetValue !== null) {
    if (budgetValue <= 20000) return 1;
    if (budgetValue <= 45000) return 2;
    if (budgetValue <= 90000) return 3;
    return 4;
  }

  if (/cheap|budget|affordable|가성비|저렴|너무 비싸면 안/i.test(text)) return 1;
  if (/moderate|적당|비싸지 않/i.test(text)) return 2;
  if (/fine dining|고급|special occasion/i.test(text)) return 3;
  if (/premium|luxury|michelin/i.test(text)) return 4;
  return 2;
}

function resolveAlias(text) {
  for (const [alias, canonical] of Object.entries(LOCATION_ALIASES).sort((left, right) => right[0].length - left[0].length)) {
    if (text.includes(alias)) {
      return canonical;
    }
  }

  return null;
}

function normalizeLocationCandidate(value) {
  const cleaned = value
    .replace(/[()[\],!?]/g, ' ')
    .replace(/\b(?:near|around|in)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/(?:에서|근처|주변|부근|인근|쪽)$/u, '')
    .trim();

  const tokens = cleaned
    .split(/\s+/)
    .map((token) => token.trim())
    .filter(Boolean)
    .filter((token) => !/^\d+(?:명|인|시|분|원)?$/u.test(token));

  while (tokens.length > 0 && LOCATION_NOISE_WORDS.has(tokens[0].toLowerCase())) {
    tokens.shift();
  }

  while (tokens.length > 0 && LOCATION_NOISE_WORDS.has(tokens[tokens.length - 1].toLowerCase())) {
    tokens.pop();
  }

  return tokens.join(' ').trim();
}

function isLikelyLocationCandidate(value) {
  if (!value) return false;
  if (LOCATION_ALIASES[value]) return true;

  const tokens = value.split(/\s+/).filter(Boolean);
  if (tokens.length === 0 || tokens.length > 4) return false;
  if (tokens.some((token) => LOCATION_NOISE_WORDS.has(token.toLowerCase()))) return false;

  if (/[가-힣]/.test(value)) {
    if (/(역|구|동|시|군|읍|면|리|가|로|캠퍼스|대학교|대학|객사|해변|해수욕장)$/u.test(value)) {
      return true;
    }
    if (tokens.length >= 2) return true;
    return value.length >= 2;
  }

  return tokens.length >= 2;
}

function formatLocationCandidate(value) {
  const normalized = normalizeLocationCandidate(value);
  if (!normalized || !isLikelyLocationCandidate(normalized)) {
    return null;
  }

  if (LOCATION_ALIASES[normalized]) {
    return LOCATION_ALIASES[normalized];
  }

  return normalized;
}

function extractLocationFromLead(text, cuisine) {
  const delimiters = [
    cuisine.matchedTerm,
    '맛집',
    '식당',
    '음식점',
    '카페',
    'restaurant',
    'cafe',
    '추천',
    '예약',
  ].filter(Boolean);

  const lower = text.toLowerCase();

  for (const delimiter of delimiters) {
    const index = lower.indexOf(delimiter.toLowerCase());
    if (index <= 0) continue;

    const candidate = formatLocationCandidate(text.slice(0, index));
    if (candidate) {
      return candidate;
    }
  }

  return null;
}

function extractLocation(text, cuisine) {
  const alias = resolveAlias(text);
  if (alias) {
    return alias;
  }

  const leadCandidate = extractLocationFromLead(text, cuisine);
  if (leadCandidate) {
    return leadCandidate;
  }

  const patterns = [
    /([가-힣A-Za-z0-9\s]+?)\s*(?:근처|주변|부근)/,
    /([가-힣A-Za-z0-9\s]+?)\s*에서/,
    /(?:near|around|in)\s+([A-Za-z0-9가-힣 ,.-]+?)(?=(?:\s+(?:for|with|under|that|which|who|tonight|today|tomorrow|please|and)\b|[.,]|$))/i,
    /([가-힣A-Za-z0-9]+(?:대학교|대학|대|캠퍼스))/,
    /([가-힣A-Za-z0-9]+역)/,
    /([가-힣A-Za-z0-9]+구)/,
    /([A-Za-z]+-dong)/i,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      const candidate = formatLocationCandidate(match[1].trim().replace(/[.,]$/, ''));
      if (candidate) {
        return candidate;
      }
    }
  }

  return DEFAULT_LOCATION;
}

function extractCuisine(text) {
  const lower = text.toLowerCase();
  for (const keyword of CUISINE_KEYWORDS) {
    const matchedTerm = keyword.terms.find((term) => lower.includes(term.toLowerCase()));
    if (matchedTerm) {
      return { ...keyword, matchedTerm };
    }
  }
  return {
    search: 'restaurant',
    label: 'restaurant',
    queryPhrase: 'restaurant',
    matchedTerm: null,
    nameHints: [],
    negativeNameHints: [],
    exactTypes: [],
    broadTypes: [],
    strictMatch: false,
    requireExactOrNameMatch: false,
    includedType: null,
    mustMatchNameHint: false,
  };
}

function buildCuisineQueryPhrase(cuisine) {
  if (cuisine.matchedTerm && /[가-힣]/.test(cuisine.matchedTerm)) {
    return cuisine.matchedTerm;
  }

  return cuisine.queryPhrase;
}

function extractAllergyFlags(text) {
  const lower = text.toLowerCase();
  return unique(
    ALLERGY_KEYWORDS.filter((keyword) =>
      keyword.terms.some((term) => lower.includes(term.toLowerCase()))
    ).map((keyword) => keyword)
  );
}

function extractTimePreference(text) {
  const normalized = text.toLowerCase();

  let match = text.match(/(오전|오후)\s*(\d{1,2})시(?:\s*(\d{1,2})분)?/);
  if (match) {
    let hour = Number.parseInt(match[2], 10);
    const minute = Number.parseInt(match[3] ?? '0', 10);
    if (match[1] === '오후' && hour < 12) hour += 12;
    if (match[1] === '오전' && hour === 12) hour = 0;
    return {
      label: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
      isSpecific: true,
    };
  }

  match = normalized.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)/);
  if (match) {
    let hour = Number.parseInt(match[1], 10);
    const minute = Number.parseInt(match[2] ?? '0', 10);
    if (match[3] === 'pm' && hour < 12) hour += 12;
    if (match[3] === 'am' && hour === 12) hour = 0;
    return {
      label: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
      isSpecific: true,
    };
  }

  if (/점심|lunch/.test(normalized)) return { label: '12:30', isSpecific: true };
  if (/저녁|dinner|tonight/.test(normalized)) return { label: '19:00', isSpecific: true };
  if (/브런치|brunch/.test(normalized)) return { label: '11:00', isSpecific: true };

  return { label: 'NOW', isSpecific: false };
}

function upperToken(value) {
  return value.replace(/[^A-Za-z0-9]/g, '').slice(0, 6).toUpperCase() || 'LIVE';
}

export function computeMaxCandidateDistance(locationQuery) {
  const normalized = locationQuery.trim();
  const primarySegment = normalized.split(',')[0].trim();
  const tokenCount = normalized.split(/[,\s]+/).filter(Boolean).length;

  if (/(대학교|대학|캠퍼스|역)$/u.test(primarySegment)) {
    if (/(대학교|대학|캠퍼스)$/u.test(primarySegment)) {
      return 4;
    }
    return 6;
  }

  if (/(동|가|로|길|객사|해변|해수욕장)$/u.test(primarySegment) || tokenCount >= 2) {
    return 10;
  }

  return 15;
}

export function parseAgentQuery(query) {
  const text = cleanText(query);
  const budgetValue = extractBudgetValue(text);
  const cuisine = extractCuisine(text);
  const allergyFlags = extractAllergyFlags(text);
  const requiresVegetarianFood = /비건|채식|vegan|vegetarian/i.test(text);
  const privateRoomRequested = /private room|룸|조용한|secluded/i.test(text);
  const locationQuery = extractLocation(text, cuisine);
  const timePreference = extractTimePreference(text);
  const maxPriceLevel = priceLevelFromBudget(budgetValue, text);
  const partySize = extractPartySize(text);

  const requiresReservable = /예약|reserve|book|booking|오마카세|course/i.test(text) || privateRoomRequested;

  return {
    originalQuery: query,
    locationQuery,
    locationShort: locationQuery.split(',')[0].trim().toUpperCase(),
    cuisineSearch: cuisine.search,
    cuisineLabel: cuisine.label.toUpperCase(),
    cuisineQueryPhrase: buildCuisineQueryPhrase(cuisine),
    cuisineNameHints: cuisine.nameHints,
    negativeCuisineNameHints: cuisine.negativeNameHints,
    preferredPlaceTypes: cuisine.exactTypes,
    fallbackPlaceTypes: cuisine.broadTypes,
    strictCuisineMatch: cuisine.strictMatch,
    requireExactOrNameCuisineMatch: cuisine.requireExactOrNameMatch,
    includedPlaceType: cuisine.includedType,
    mustMatchCuisineNameHint: cuisine.mustMatchNameHint ?? false,
    partySize,
    budgetValue,
    maxPriceLevel,
    maxPriceLevelLabel: PRICE_LEVEL_LABELS[maxPriceLevel],
    requiresReservable,
    requiresVegetarianFood,
    privateRoomRequested,
    allergyFlags,
    allergyPrimaryCode: allergyFlags[0]?.code ?? null,
    allergyPrimaryLabel: allergyFlags[0]?.label ?? null,
    dietaryToken: allergyFlags[0]?.code ?? (requiresVegetarianFood ? 'VEG' : 'RSV'),
    timePreference,
    minRating: 4.0,
    candidateLimit: 6,
    maxCandidateDistanceKm: computeMaxCandidateDistance(locationQuery),
    languageCode: /[가-힣]/.test(text) ? 'ko' : 'en',
    regionCode: /부산|해운대/.test(text) ? 'KR' : 'KR',
    budgetOctagonLabel:
      budgetValue !== null ? `${Math.round(budgetValue / 10000)}MAN` : `LV${maxPriceLevel}`,
    timeOctagonLabel: timePreference.label,
    dietaryOctagonLabel: upperToken(allergyFlags[0]?.code ?? (requiresVegetarianFood ? 'veg' : 'rsv')),
  };
}
