const TEXT_SEARCH_URL = 'https://places.googleapis.com/v1/places:searchText';
const PLACE_DETAILS_URL = 'https://places.googleapis.com/v1/places';

const PRICE_LEVEL_ORDER = {
  PRICE_LEVEL_FREE: 0,
  PRICE_LEVEL_INEXPENSIVE: 1,
  PRICE_LEVEL_MODERATE: 2,
  PRICE_LEVEL_EXPENSIVE: 3,
  PRICE_LEVEL_VERY_EXPENSIVE: 4,
};

const PRICE_LEVEL_LABELS = {
  0: 'free',
  1: 'budget',
  2: 'moderate',
  3: 'elevated',
  4: 'premium',
};

const LOCATION_CONTEXT_HINTS = {
  '청주성안길': ['북문로', '성안로', '북문로1가', '북문로2가'],
  '성안길': ['북문로', '성안로', '북문로1가', '북문로2가'],
  '전북대학교': ['덕진동', '금암동', '명륜3길', '명륜4길'],
  '노원역': ['상계동', '노해로', '상계로'],
  '상봉역': ['상봉동', '망우로', '면목로', '상봉로'],
  '마포구청역': ['성산동', '망원동', '월드컵로'],
  '평택역': ['평택동', '신평동', '통복동'],
  '평택동': ['평택동', '신평동', '통복동'],
  '전주혁신도시': ['중동', '만성동', '이서면', '오공로', '안전로'],
  '전북혁신도시': ['중동', '만성동', '이서면', '오공로', '안전로'],
  '철산역': ['철산동', '오리로', '철산로'],
  '철산동': ['철산동', '오리로', '철산로', '하안동'],
  '광교': ['이의동', '원천동', '하동', '광교호수로', '센트럴파크로'],
  '대전은행동': ['은행동', '대흥동', '중앙로', '목척교'],
  '일산웨스턴돔': ['장항동', '웨스턴돔', '백마로'],
  '장항동웨스턴돔': ['장항동', '웨스턴돔', '백마로'],
  '광안리': ['광안해변로', '광안동', '민락동'],
  '포항영일대': ['해안로', '두호동'],
  '영일대': ['해안로', '두호동'],
  '광주상무지구': ['치평동'],
  '상무지구': ['치평동'],
};

export class GooglePlacesRequestError extends Error {}

function buildSearchQuery(goal) {
  const descriptors = [];
  if (goal.requiresVegetarianFood) descriptors.push('vegetarian-friendly');
  if (goal.cuisineQueryPhrase && goal.cuisineQueryPhrase !== 'restaurant') {
    descriptors.push(goal.cuisineQueryPhrase);
  } else if (goal.cuisineSearch && goal.cuisineSearch !== 'restaurant') {
    descriptors.push(goal.cuisineSearch);
  }
  if (goal.privateRoomRequested) descriptors.push('private room');
  if (!descriptors.some((item) => item.includes('restaurant') || item === 'cafe')) {
    descriptors.push('restaurant');
  }
  return `${descriptors.join(' ')} near ${goal.locationQuery}`;
}

function buildSearchQueries(goal) {
  const variants = Array.isArray(goal.searchQueryVariants) ? goal.searchQueryVariants : [];
  return [...new Set([...variants, buildSearchQuery(goal)].map((item) => item.trim()).filter(Boolean))];
}

function haversineKm(left, right) {
  const toRad = (value) => (value * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(right.latitude - left.latitude);
  const dLng = toRad(right.longitude - left.longitude);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(left.latitude)) * Math.cos(toRad(right.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * earthRadiusKm * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function extractLocationTokens(locationQuery) {
  return [...new Set(
    locationQuery
      .split(/[,\s]+/)
      .map((token) => token.trim().toLowerCase().replace(/[^a-z0-9가-힣]/g, ''))
      .filter(Boolean)
      .filter(
        (token) =>
          token.length >= 2 &&
          !['seoul', 'busan', 'station', 'south', 'korea', 'kr', 'coex'].includes(token)
      )
  )];
}

function expandLocalityToken(token) {
  const normalized = token.trim().toLowerCase().replace(/[^a-z0-9가-힣]/g, '');
  const variants = new Set([normalized]);

  if (/[가-힣]{3,}(동|가|로|길|역|읍|면|리)$/u.test(normalized)) {
    variants.add(normalized.slice(0, -1));
  }

  if (/[a-z]{3,}dong$/i.test(normalized)) {
    variants.add(normalized.replace(/dong$/i, ''));
  }

  return [...variants].filter((item) => item.length >= 2);
}

function extractStrictLocalityTokens(locationQuery) {
  const primarySegment = locationQuery.split(',')[0]?.trim() ?? locationQuery.trim();
  const primaryKey = primarySegment.replace(/\s+/g, '');
  const contextualHints = LOCATION_CONTEXT_HINTS[primaryKey] ?? [];

  return [...new Set(
    [
      ...primarySegment
        .split(/\s+/)
        .map((token) => token.trim())
        .filter(Boolean),
      ...contextualHints,
    ]
      .map((token) => token.toLowerCase().replace(/[^a-z0-9가-힣]/g, ''))
      .filter(Boolean)
      .filter((token) => /(동|가|로|길|읍|면|리)$/u.test(token) || /dong$/i.test(token) || token.length >= 3)
      .flatMap((token) => expandLocalityToken(token))
  )];
}

function computeLocationBiasRadius(goal) {
  const primarySegment = goal.locationQuery.split(',')[0]?.trim() ?? goal.locationQuery.trim();
  const tokenCount = goal.locationQuery.split(/[,\s]+/).filter(Boolean).length;

  if (/(동|가|로|길)$/u.test(primarySegment)) return 1800;
  if (/(역|대학교|대학|캠퍼스)$/u.test(primarySegment)) return 2200;
  if (tokenCount >= 2) return 2200;
  return 2500;
}

function scoreCandidate(place, goal, anchorLocation) {
  const types = place.types ?? [];
  const exactTypes = goal.preferredPlaceTypes ?? [];
  const broadTypes = goal.fallbackPlaceTypes ?? [];
  const nameHints = (goal.cuisineNameHints ?? []).map((item) => item.toLowerCase());
  const negativeNameHints = (goal.negativeCuisineNameHints ?? []).map((item) => item.toLowerCase());
  const locationTokens = extractLocationTokens(goal.locationQuery);
  const strictLocalityTokens = extractStrictLocalityTokens(goal.locationQuery);
  const name = (place.displayName?.text ?? '').toLowerCase();
  const address = (place.formattedAddress ?? '').toLowerCase();
  const locationText = `${name} ${address}`;
  const primaryType = place.primaryType ?? '';

  let score = (place.rating ?? 0) * 10 + Math.min(place.userRatingCount ?? 0, 300) / 30;

  const exactTypeSignal =
    exactTypes.includes(primaryType) || types.some((type) => exactTypes.includes(type));
  const broadTypeSignal =
    broadTypes.includes(primaryType) || types.some((type) => broadTypes.includes(type));
  const nameSignal = nameHints.some((hint) => name.includes(hint));
  const negativeNameSignal = negativeNameHints.some((hint) => name.includes(hint));
  const locationMatchCount = locationTokens.filter((token) => locationText.includes(token)).length;
  const strictLocalityMatchCount = strictLocalityTokens.filter((token) => locationText.includes(token)).length;
  let distanceKm = null;

  if (exactTypeSignal) score += 80;
  if (broadTypeSignal) score += 30;
  if (nameSignal) score += 35;
  if (negativeNameSignal) score -= 50;
  if (locationMatchCount > 0) score += Math.min(32, locationMatchCount * 12);
  if (locationTokens.length > 1 && locationMatchCount === locationTokens.length) score += 24;
  if (strictLocalityMatchCount > 0) score += 28 + Math.min(18, strictLocalityMatchCount * 9);

  if (anchorLocation && place.location) {
    distanceKm = haversineKm(anchorLocation, place.location);
    score += Math.max(0, 36 - distanceKm * 12);
    if (distanceKm > 3.5) {
      score -= 18;
    }
  }

  const cuisineSignal =
    (exactTypeSignal ? 1 : 0) + (broadTypeSignal ? 1 : 0) + (nameSignal ? 1 : 0);

  return {
    score,
    cuisineSignal,
    exactTypeSignal,
    broadTypeSignal,
    nameSignal,
    negativeNameSignal,
    locationMatchCount,
    strictLocalityMatchCount,
    distanceKm,
  };
}

async function requestJson(url, apiKey, fieldMask, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': fieldMask,
      ...(options.headers ?? {}),
    },
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new GooglePlacesRequestError(`Google Places API ${response.status}: ${detail}`);
  }

  return response.json();
}

export function priceLevelRank(value) {
  return value ? PRICE_LEVEL_ORDER[value] ?? null : null;
}

export function formatPriceLevel(value) {
  const rank = priceLevelRank(value);
  if (rank === null) return 'unknown';
  return `LV${rank} / ${PRICE_LEVEL_LABELS[rank]}`;
}

export class GooglePlacesClient {
  constructor(apiKey) {
    this.apiKey = apiKey;
  }

  async resolveLocationAnchor(goal, networkStats) {
    networkStats.searchCalls += 1;
    const response = await requestJson(
      TEXT_SEARCH_URL,
      this.apiKey,
      ['places.id', 'places.displayName', 'places.location'].join(','),
      {
        method: 'POST',
        body: JSON.stringify({
          textQuery: goal.locationQuery,
          pageSize: 1,
          languageCode: goal.languageCode,
          regionCode: goal.regionCode,
        }),
      }
    );

    return response.places?.[0]?.location ?? null;
  }

  async searchText(body, networkStats) {
    networkStats.searchCalls += 1;
    const response = await requestJson(
      TEXT_SEARCH_URL,
      this.apiKey,
      [
        'places.id',
        'places.displayName',
        'places.formattedAddress',
        'places.location',
        'places.rating',
        'places.userRatingCount',
        'places.priceLevel',
        'places.primaryType',
        'places.primaryTypeDisplayName',
        'places.types',
      ].join(','),
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    );

    return response.places ?? [];
  }

  rankCandidates(rawPlaces, goal, anchorLocation) {
    let places = rawPlaces;

    if (goal.cuisineSearch !== 'restaurant') {
      let scoredPlaces = places.map((place) => ({ place, ...scoreCandidate(place, goal, anchorLocation) }));
      const hasStrictLocalityMatch = scoredPlaces.some((item) => item.strictLocalityMatchCount > 0);
      const hasCuisineNameMatch = scoredPlaces.some((item) => item.nameSignal);

      places = scoredPlaces
        .filter((item) => {
          if (
            item.distanceKm !== null &&
            typeof goal.maxCandidateDistanceKm === 'number' &&
            item.distanceKm > goal.maxCandidateDistanceKm
          ) {
            return false;
          }
          const rating = item.place.rating ?? null;
          if (rating !== null && rating < goal.minRating) {
            if (!(item.strictLocalityMatchCount > 0 && rating >= goal.minRating - 0.5)) {
              return false;
            }
          }
          if (!goal.strictCuisineMatch) {
            return true;
          }
          if (item.place.rating === null && item.place.userRatingCount === null) {
            return item.nameSignal && (item.strictLocalityMatchCount > 0 || item.locationMatchCount > 0);
          }
          if (item.negativeNameSignal && !item.nameSignal) {
            return false;
          }
          if (goal.mustMatchCuisineNameHint && hasCuisineNameMatch && !item.nameSignal) {
            return false;
          }
          if (goal.requireExactOrNameCuisineMatch) {
            return item.exactTypeSignal || item.nameSignal;
          }
          return item.cuisineSignal > 0;
        })
        .map((item) => ({
          ...item,
          rankingScore:
            item.score +
            (hasStrictLocalityMatch ? (item.strictLocalityMatchCount > 0 ? 68 : -42) : 0) +
            (item.strictLocalityMatchCount > 0 && item.nameSignal ? 28 : 0),
        }))
        .sort((left, right) => right.rankingScore - left.rankingScore)
        .map((item) => item.place);
    } else {
      places = places.filter((place) => (place.rating ?? goal.minRating) >= goal.minRating);
    }

    return places.map((place) => ({
      placeId: place.id,
      name: place.displayName?.text ?? 'Unknown',
      address: place.formattedAddress ?? 'Unknown address',
      rating: place.rating ?? null,
      userRatingCount: place.userRatingCount ?? null,
      priceLevel: place.priceLevel ?? null,
      primaryType: place.primaryType ?? null,
      types: place.types ?? [],
    }));
  }

  async searchCandidates(goal, networkStats) {
    const anchorLocation = await this.resolveLocationAnchor(goal, networkStats);
    const searchQueries = buildSearchQueries(goal);
    const mergedRawPlaces = new Map();
    const rawPageSize = Math.max(goal.candidateLimit * 2, 10);

    const pushRawPlaces = (items) => {
      for (const item of items) {
        if (item?.id && !mergedRawPlaces.has(item.id)) {
          mergedRawPlaces.set(item.id, item);
        }
      }
    };

    for (const query of searchQueries) {
      const baseBody = {
        textQuery: query,
        pageSize: rawPageSize,
        languageCode: goal.languageCode,
        regionCode: goal.regionCode,
        rankPreference: 'RELEVANCE',
        ...(anchorLocation
          ? {
              locationBias: {
                circle: {
                  center: anchorLocation,
                  radius: computeLocationBiasRadius(goal),
                },
              },
            }
          : {}),
      };

      const strictBody = goal.includedPlaceType
        ? {
            ...baseBody,
            includedType: goal.includedPlaceType,
            strictTypeFiltering: true,
          }
        : baseBody;

      const strictPlaces = await this.searchText(strictBody, networkStats);
      pushRawPlaces(strictPlaces);

      if (goal.includedPlaceType && strictPlaces.length < rawPageSize) {
        pushRawPlaces(await this.searchText(baseBody, networkStats));
      }
    }

    if (mergedRawPlaces.size === 0) {
      return [];
    }

    return this.rankCandidates([...mergedRawPlaces.values()], goal, anchorLocation).slice(0, goal.candidateLimit);
  }

  async fetchDetails(placeId, networkStats) {
    networkStats.detailsCalls += 1;
    const response = await requestJson(
      `${PLACE_DETAILS_URL}/${encodeURIComponent(placeId)}`,
      this.apiKey,
      [
        'id',
        'displayName',
        'formattedAddress',
        'rating',
        'userRatingCount',
        'priceLevel',
        'currentOpeningHours',
        'businessStatus',
        'reservable',
        'goodForGroups',
        'dineIn',
        'servesVegetarianFood',
        'googleMapsUri',
        'websiteUri',
      ].join(',')
    );

    return {
      placeId: response.id,
      name: response.displayName?.text ?? 'Unknown',
      address: response.formattedAddress ?? 'Unknown address',
      rating: response.rating ?? null,
      userRatingCount: response.userRatingCount ?? null,
      priceLevel: response.priceLevel ?? null,
      openNow: response.currentOpeningHours?.openNow ?? null,
      businessStatus: response.businessStatus ?? null,
      reservable: response.reservable ?? null,
      goodForGroups: response.goodForGroups ?? null,
      dineIn: response.dineIn ?? null,
      servesVegetarianFood: response.servesVegetarianFood ?? null,
      googleMapsUri: response.googleMapsUri ?? null,
      websiteUri: response.websiteUri ?? null,
    };
  }
}
