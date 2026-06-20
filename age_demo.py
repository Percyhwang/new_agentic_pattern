from __future__ import annotations

import argparse
import json
import os
import sys
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


TEXT_SEARCH_URL = "https://places.googleapis.com/v1/places:searchText"
PLACE_DETAILS_URL = "https://places.googleapis.com/v1/places/{place_id}"

PRICE_LEVEL_ORDER = {
    "PRICE_LEVEL_FREE": 0,
    "PRICE_LEVEL_INEXPENSIVE": 1,
    "PRICE_LEVEL_MODERATE": 2,
    "PRICE_LEVEL_EXPENSIVE": 3,
    "PRICE_LEVEL_VERY_EXPENSIVE": 4,
}

PRICE_LEVEL_LABELS = {
    0: "free",
    1: "inexpensive",
    2: "moderate",
    3: "expensive",
    4: "very expensive",
}


class GooglePlacesConfigError(RuntimeError):
    pass


class GooglePlacesRequestError(RuntimeError):
    pass


@dataclass(frozen=True)
class DiningGoal:
    location_query: str
    party_size: int
    max_price_level: int
    requires_reservable: bool
    requires_vegetarian_food: bool
    allergy_requirement: Optional[str]
    min_rating: float
    candidate_limit: int
    language_code: str
    region_code: str


@dataclass(frozen=True)
class PlaceSummary:
    place_id: str
    name: str
    address: str
    rating: Optional[float]
    user_rating_count: Optional[int]
    price_level: Optional[str]


@dataclass(frozen=True)
class PlaceDetails:
    place_id: str
    name: str
    address: str
    rating: Optional[float]
    user_rating_count: Optional[int]
    price_level: Optional[str]
    open_now: Optional[bool]
    business_status: Optional[str]
    reservable: Optional[bool]
    good_for_groups: Optional[bool]
    dine_in: Optional[bool]
    serves_vegetarian_food: Optional[bool]
    google_maps_uri: Optional[str]
    website_uri: Optional[str]


@dataclass
class Evaluation:
    hard_failures: List[str] = field(default_factory=list)
    manual_checks: List[str] = field(default_factory=list)


@dataclass
class AgentMetrics:
    search_calls: int = 0
    details_calls: int = 0
    verification_calls: int = 0
    handoff_attempts: int = 0
    weighted_cost: int = 0

    def record_search(self) -> None:
        self.search_calls += 1

    def record_details(self) -> None:
        self.details_calls += 1

    def record_verification(self) -> None:
        self.verification_calls += 1
        self.weighted_cost += 1

    def record_handoff(self) -> None:
        self.handoff_attempts += 1
        self.weighted_cost += 5


@dataclass
class AgentOutcome:
    status: str
    candidate: Optional[PlaceDetails]
    summary: str
    manual_checks: List[str]
    logs: List[str]
    metrics: AgentMetrics


def load_api_key() -> str:
    key = os.getenv("GOOGLE_PLACES_API_KEY")
    if key:
        return key

    env_path = Path(__file__).with_name(".env")
    if env_path.exists():
        for raw_line in env_path.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            name, value = line.split("=", 1)
            if name.strip() == "GOOGLE_PLACES_API_KEY" and value.strip():
                return value.strip()

    raise GooglePlacesConfigError(
        "GOOGLE_PLACES_API_KEY is missing. Set it in your shell or create a local .env file."
    )


def api_request(
    method: str,
    url: str,
    api_key: str,
    field_mask: str,
    body: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    payload = None
    headers = {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": api_key,
        "X-Goog-FieldMask": field_mask,
    }

    if body is not None:
        payload = json.dumps(body).encode("utf-8")

    request = Request(url=url, data=payload, headers=headers, method=method)

    try:
        with urlopen(request, timeout=20) as response:
            return json.loads(response.read().decode("utf-8"))
    except HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")
        raise GooglePlacesRequestError(f"HTTP {exc.code} from Google Places API: {detail}") from exc
    except URLError as exc:
        raise GooglePlacesRequestError(f"Network error while calling Google Places API: {exc}") from exc


def price_level_rank(value: Optional[str]) -> Optional[int]:
    if value is None:
        return None
    return PRICE_LEVEL_ORDER.get(value)


def format_price_level(value: Optional[str]) -> str:
    rank = price_level_rank(value)
    if rank is None:
        return "unknown"
    return f"{rank} ({PRICE_LEVEL_LABELS.get(rank, 'unknown')})"


class GooglePlacesClient:
    def __init__(self, api_key: str) -> None:
        self.api_key = api_key

    def search_candidates(self, goal: DiningGoal, metrics: AgentMetrics) -> List[PlaceSummary]:
        body = {
            "textQuery": f"restaurants near {goal.location_query}",
            "includedType": "restaurant",
            "strictTypeFiltering": True,
            "pageSize": goal.candidate_limit,
            "languageCode": goal.language_code,
            "regionCode": goal.region_code,
            "minRating": goal.min_rating,
            "rankPreference": "RELEVANCE",
        }
        field_mask = ",".join(
            [
                "places.id",
                "places.displayName",
                "places.formattedAddress",
                "places.rating",
                "places.userRatingCount",
                "places.priceLevel",
            ]
        )
        metrics.record_search()
        response = api_request("POST", TEXT_SEARCH_URL, self.api_key, field_mask, body)
        places = response.get("places", [])

        candidates: List[PlaceSummary] = []
        for place in places:
            candidates.append(
                PlaceSummary(
                    place_id=place["id"],
                    name=place.get("displayName", {}).get("text", "Unknown"),
                    address=place.get("formattedAddress", "Unknown address"),
                    rating=place.get("rating"),
                    user_rating_count=place.get("userRatingCount"),
                    price_level=place.get("priceLevel"),
                )
            )
        return candidates

    def fetch_details(self, place_id: str, metrics: AgentMetrics) -> PlaceDetails:
        field_mask = ",".join(
            [
                "id",
                "displayName",
                "formattedAddress",
                "rating",
                "userRatingCount",
                "priceLevel",
                "currentOpeningHours",
                "businessStatus",
                "reservable",
                "goodForGroups",
                "dineIn",
                "servesVegetarianFood",
                "googleMapsUri",
                "websiteUri",
            ]
        )
        metrics.record_details()
        response = api_request(
            "GET",
            PLACE_DETAILS_URL.format(place_id=place_id),
            self.api_key,
            field_mask,
        )
        return PlaceDetails(
            place_id=response["id"],
            name=response.get("displayName", {}).get("text", "Unknown"),
            address=response.get("formattedAddress", "Unknown address"),
            rating=response.get("rating"),
            user_rating_count=response.get("userRatingCount"),
            price_level=response.get("priceLevel"),
            open_now=response.get("currentOpeningHours", {}).get("openNow"),
            business_status=response.get("businessStatus"),
            reservable=response.get("reservable"),
            good_for_groups=response.get("goodForGroups"),
            dine_in=response.get("dineIn"),
            serves_vegetarian_food=response.get("servesVegetarianFood"),
            google_maps_uri=response.get("googleMapsUri"),
            website_uri=response.get("websiteUri"),
        )


def evaluate_candidate(details: PlaceDetails, goal: DiningGoal) -> Evaluation:
    evaluation = Evaluation()

    if details.business_status == "CLOSED_PERMANENTLY":
        evaluation.hard_failures.append("permanently closed")

    if details.open_now is False:
        evaluation.hard_failures.append("currently closed")
    elif details.open_now is None:
        evaluation.manual_checks.append("opening status could not be verified from Google Places")

    budget_rank = price_level_rank(details.price_level)
    if budget_rank is None:
        evaluation.manual_checks.append("price level is missing, so budget fit needs manual confirmation")
    elif budget_rank > goal.max_price_level:
        evaluation.hard_failures.append(
            f"price level {format_price_level(details.price_level)} exceeds the allowed maximum"
        )

    if goal.requires_reservable:
        if details.reservable is False:
            evaluation.hard_failures.append("not marked as reservable")
        elif details.reservable is None:
            evaluation.manual_checks.append("reservation support is unknown and needs manual confirmation")

    if details.dine_in is False:
        evaluation.hard_failures.append("does not appear to support dine-in")
    elif details.dine_in is None:
        evaluation.manual_checks.append("dine-in support is unknown and should be checked manually")

    if goal.party_size >= 4:
        if details.good_for_groups is False:
            evaluation.hard_failures.append("not marked as suitable for groups")
        elif details.good_for_groups is None:
            evaluation.manual_checks.append("group suitability is unknown and should be checked manually")

    if goal.requires_vegetarian_food:
        if details.serves_vegetarian_food is False:
            evaluation.hard_failures.append("does not indicate vegetarian-friendly service")
        elif details.serves_vegetarian_food is None:
            evaluation.manual_checks.append("vegetarian support is unknown and needs manual confirmation")

    if goal.allergy_requirement:
        evaluation.manual_checks.append(
            f"Google Places cannot directly verify '{goal.allergy_requirement}' allergy handling"
        )

    return evaluation


class BaselineReactiveAgent:
    def __init__(self, client: GooglePlacesClient) -> None:
        self.client = client
        self.logs: List[str] = []
        self.metrics = AgentMetrics()

    def run(self, goal: DiningGoal) -> AgentOutcome:
        candidates = self.client.search_candidates(goal, self.metrics)
        if not candidates:
            return AgentOutcome(
                status="failed",
                candidate=None,
                summary="No restaurant candidates were returned from Google Places.",
                manual_checks=[],
                logs=["No candidates were returned from the search step."],
                metrics=self.metrics,
            )

        self.logs.append("Baseline plan: trust the raw Google Places ranking and act first.")
        self.logs.append("Candidate order from Google Places:")
        for idx, candidate in enumerate(candidates, start=1):
            self.logs.append(
                f"  {idx}. {candidate.name} | rating={candidate.rating} | price={format_price_level(candidate.price_level)}"
            )

        for candidate in candidates:
            self.metrics.record_handoff()
            self.logs.append(f"Attempt booking handoff for {candidate.name} without pre-verification.")
            details = self.client.fetch_details(candidate.place_id, self.metrics)
            evaluation = evaluate_candidate(details, goal)

            if evaluation.hard_failures:
                self.logs.append(f"Late failure for {candidate.name}: {', '.join(evaluation.hard_failures)}.")
                continue

            status = "manual_confirmation_required" if evaluation.manual_checks else "ready_for_handoff"
            summary = (
                f"{details.name} passed baseline selection."
                if not evaluation.manual_checks
                else f"{details.name} is the best current candidate, but manual confirmation is still needed."
            )
            for item in evaluation.manual_checks:
                self.logs.append(f"Manual check remaining for {candidate.name}: {item}.")
            return AgentOutcome(
                status=status,
                candidate=details,
                summary=summary,
                manual_checks=evaluation.manual_checks,
                logs=self.logs,
                metrics=self.metrics,
            )

        return AgentOutcome(
            status="failed",
            candidate=None,
            summary="Baseline agent could not find a usable restaurant candidate.",
            manual_checks=[],
            logs=self.logs,
            metrics=self.metrics,
        )


class AGEAgent:
    def __init__(self, client: GooglePlacesClient) -> None:
        self.client = client
        self.logs: List[str] = []
        self.metrics = AgentMetrics()

    def run(self, goal: DiningGoal) -> AgentOutcome:
        candidates = self.client.search_candidates(goal, self.metrics)
        if not candidates:
            return AgentOutcome(
                status="failed",
                candidate=None,
                summary="No restaurant candidates were returned from Google Places.",
                manual_checks=[],
                logs=["No candidates were returned from the search step."],
                metrics=self.metrics,
            )

        self.logs.append("AGE plan: verify risky assumptions before attempting booking handoff.")
        self.logs.append("Candidate order from Google Places:")
        for idx, candidate in enumerate(candidates, start=1):
            self.logs.append(
                f"  {idx}. {candidate.name} | rating={candidate.rating} | price={format_price_level(candidate.price_level)}"
            )

        assumption_order = [
            ("open_now", 0.95),
            ("budget_fit", 0.85),
            ("reservable", 0.80 if goal.requires_reservable else 0.20),
            ("group_fit", 0.75 if goal.party_size >= 4 else 0.30),
            ("vegetarian_support", 0.70 if goal.requires_vegetarian_food else 0.20),
            ("allergy_support", 0.90 if goal.allergy_requirement else 0.10),
        ]
        assumption_order.sort(key=lambda item: item[1], reverse=True)

        for candidate in candidates:
            self.logs.append(f"Extract assumptions for {candidate.name}.")
            self.metrics.record_verification()
            details = self.client.fetch_details(candidate.place_id, self.metrics)
            evaluation = evaluate_candidate(details, goal)

            for assumption_name, risk in assumption_order:
                self.logs.append(
                    f"Verify assumption '{assumption_name}' for {candidate.name} (risk={risk:.2f})."
                )

            if evaluation.hard_failures:
                self.logs.append(
                    f"Contradiction found for {candidate.name}: {', '.join(evaluation.hard_failures)}."
                )
                self.logs.append("Repair restaurant choice only.")
                continue

            self.logs.append(f"All hard constraints passed for {candidate.name}.")
            self.metrics.record_handoff()
            self.logs.append(f"Prepare booking handoff for {candidate.name} after verification.")

            status = "manual_confirmation_required" if evaluation.manual_checks else "ready_for_handoff"
            summary = (
                f"{details.name} is ready for booking handoff."
                if not evaluation.manual_checks
                else f"{details.name} passed automated checks, but some assumptions still need manual confirmation."
            )
            for item in evaluation.manual_checks:
                self.logs.append(f"Manual check remaining for {candidate.name}: {item}.")
            return AgentOutcome(
                status=status,
                candidate=details,
                summary=summary,
                manual_checks=evaluation.manual_checks,
                logs=self.logs,
                metrics=self.metrics,
            )

        return AgentOutcome(
            status="failed",
            candidate=None,
            summary="AGE agent could not find a usable restaurant candidate.",
            manual_checks=[],
            logs=self.logs,
            metrics=self.metrics,
        )


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="AGE demo backed by Google Places API.")
    parser.add_argument("--location", default="Seongsu Station, Seoul", help="Search location query.")
    parser.add_argument("--party-size", type=int, default=4, help="Number of diners.")
    parser.add_argument(
        "--max-price-level",
        type=int,
        choices=[1, 2, 3, 4],
        default=2,
        help="Maximum Google price level: 1=inexpensive, 2=moderate, 3=expensive, 4=very expensive.",
    )
    parser.add_argument("--requires-reservable", action="store_true", help="Require reservable places.")
    parser.add_argument(
        "--requires-vegetarian-food",
        action="store_true",
        help="Require restaurants marked as serving vegetarian food.",
    )
    parser.add_argument(
        "--allergy",
        default="peanut",
        help="Allergy requirement note. Google Places cannot verify this directly, so it becomes a manual gate.",
    )
    parser.add_argument("--min-rating", type=float, default=4.0, help="Minimum rating for candidate search.")
    parser.add_argument("--candidate-limit", type=int, default=8, help="Number of search candidates to inspect.")
    parser.add_argument("--language-code", default="ko", help="Google Places response language code.")
    parser.add_argument("--region-code", default="KR", help="Google Places region code.")
    return parser


def print_outcome(name: str, outcome: AgentOutcome) -> None:
    print(f"\n=== {name} ===")
    print(f"Status: {outcome.status}")
    print(f"Summary: {outcome.summary}")
    print(
        "Metrics: "
        f"search_calls={outcome.metrics.search_calls}, "
        f"details_calls={outcome.metrics.details_calls}, "
        f"verification_calls={outcome.metrics.verification_calls}, "
        f"handoff_attempts={outcome.metrics.handoff_attempts}, "
        f"weighted_cost={outcome.metrics.weighted_cost}"
    )

    if outcome.candidate:
        print("Selected candidate:")
        print(f"  Name   : {outcome.candidate.name}")
        print(f"  Address: {outcome.candidate.address}")
        print(f"  Rating : {outcome.candidate.rating}")
        print(f"  Price  : {format_price_level(outcome.candidate.price_level)}")
        if outcome.candidate.google_maps_uri:
            print(f"  Maps   : {outcome.candidate.google_maps_uri}")
        if outcome.candidate.website_uri:
            print(f"  Website: {outcome.candidate.website_uri}")

    if outcome.manual_checks:
        print("Manual checks:")
        for item in outcome.manual_checks:
            print(f"  - {item}")

    print("Trace:")
    for line in outcome.logs:
        print(f"  - {line}")


def main() -> int:
    parser = build_parser()
    args = parser.parse_args()

    try:
        api_key = load_api_key()
    except GooglePlacesConfigError as exc:
        print(exc, file=sys.stderr)
        print("Copy .env.example to .env and add your key locally, or export GOOGLE_PLACES_API_KEY.", file=sys.stderr)
        return 1

    goal = DiningGoal(
        location_query=args.location,
        party_size=args.party_size,
        max_price_level=args.max_price_level,
        requires_reservable=args.requires_reservable,
        requires_vegetarian_food=args.requires_vegetarian_food,
        allergy_requirement=args.allergy.strip() or None,
        min_rating=args.min_rating,
        candidate_limit=args.candidate_limit,
        language_code=args.language_code,
        region_code=args.region_code,
    )

    client = GooglePlacesClient(api_key)
    try:
        baseline_outcome = BaselineReactiveAgent(client).run(goal)
        age_outcome = AGEAgent(client).run(goal)
    except GooglePlacesRequestError as exc:
        print(f"Google Places request failed: {exc}", file=sys.stderr)
        return 2

    print("Demo: Restaurant Recommendation with Google Places + AGE")
    print(
        "Goal: "
        f"{goal.location_query} near restaurants, party_size={goal.party_size}, "
        f"max_price_level={goal.max_price_level}, reservable={goal.requires_reservable}, "
        f"vegetarian={goal.requires_vegetarian_food}, allergy={goal.allergy_requirement or 'none'}"
    )
    print_outcome("Baseline Reactive Agent", baseline_outcome)
    print_outcome("AGE Agent", age_outcome)

    print("\nObservation:")
    print("Weighted cost models expensive downstream handoff mistakes more heavily than verification checks.")
    print("Google Places powers live candidate retrieval and structured verification fields.")
    print("Fields like allergy handling are not directly exposed, so AGE keeps them as manual confirmation gates.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
