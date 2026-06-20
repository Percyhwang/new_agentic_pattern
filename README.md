# AGE Restaurant Agent

이 프로젝트는 새로운 agentic pattern인 **AGE (Assumption-Gated Execution)** 를 제안하고, 이를 **식당 추천 및 예약 보조 에이전트**로 구현한 과제 결과물입니다.

## 1. 어떤 새로운 agentic pattern을 활용했는가

이 프로젝트의 핵심 패턴은 **AGE (Assumption-Gated Execution)** 입니다.

AGE는 에이전트가 바로 행동하지 않고, 먼저 자신의 판단 뒤에 숨어 있는 가정을 추출한 다음, 그중에서 실패 위험이 큰 가정부터 검증한 뒤 실행하는 패턴입니다.

핵심 흐름은 다음과 같습니다.

1. 사용자 요청에서 목표와 제약 조건을 해석한다.
2. 계획이 성립하기 위해 필요한 가정을 추출한다.
3. 가정마다 위험도를 부여한다.
4. 위험한 가정부터 검증한다.
5. 검증에 실패하면 전체를 다시 짜지 않고, 문제가 된 부분만 국소 수정한다.

이 프로젝트에서는 특히 아래 가정들을 중요하게 다룹니다.

- 사용자가 말한 지역을 정확히 이해했는가
- 요청한 음식 종류를 정확히 이해했는가
- 추천 후보가 실제로 해당 지역에 있는가
- 후보가 실제로 그 메뉴를 제공하는가
- 영업 여부, 예산 적합성, 예약 가능성 같은 조건이 충족되는가

관련 상세 설명은 [agentic pattern.md](./agentic%20pattern.md) 와 [TASK2_AGE_PATTERN.md](./TASK2_AGE_PATTERN.md) 에 정리되어 있습니다.

## 2. 어떤 서비스를 이 패턴으로 구현했는가

AGE 패턴을 적용한 서비스는 **지역·메뉴·제약 조건 기반 식당 추천 및 예약 보조 에이전트**입니다.

예를 들어 사용자가 다음과 같이 요청할 수 있습니다.

- `전주 객사 초밥 맛집 추천해줘`
- `부산 서면 라멘 맛집 추천해줘`
- `제주 함덕 흑돼지 맛집 알려줘`
- `대전 둔산동 소개팅하기 좋은 파스타집 추천해줘`

서비스는 다음 과정을 통해 답변합니다.

1. 질의에서 지역, 메뉴, 목적, 제약 조건을 추출한다.
2. Google Places API로 후보 식당을 수집한다.
3. 후보가 요청 지역과 메뉴에 맞는지 먼저 검증한다.
4. 필요하면 LLM planner가 질의 해석과 검색 표현을 보강한다.
5. 조건에 맞지 않는 후보는 버리고 다음 후보로 국소 수정한다.
6. 최종적으로 사용자 요청에 더 부합하는 추천 결과를 반환한다.

구현 구성은 다음과 같습니다.

- 프론트엔드: React + Vite
- 백엔드: Express
- 외부 API: Google Places API
- 선택적 보강: OpenAI Responses API
- 배포 환경: Docker, Docker Compose, Nginx

## 3. 어떻게 실행하는가

### 로컬 개발 실행

`app` 디렉토리로 이동한 뒤 실행합니다.

```bash
cd app
npm install
npm run dev
```

실행 후 확인 주소:

- 프론트엔드: `http://localhost:5173`
- 백엔드 API: `http://localhost:8787`

### Docker 실행

먼저 `app/.env.example`을 복사해 `app/.env`를 만들고 API 키를 입력합니다.

```bash
cd app
cp .env.example .env
docker compose up --build
```

실행 후 확인 주소:

- 프론트엔드: `http://localhost:8080`
- 백엔드 API: `http://localhost:8787`

종료:

```bash
docker compose down
```

### 환경 변수

`app/.env`에 아래 값을 설정합니다.

```env
GOOGLE_PLACES_API_KEY=your_google_places_api_key
OPENAI_API_KEY=your_openai_api_key
OPENAI_MODEL=gpt-5.4-mini
```

- `GOOGLE_PLACES_API_KEY`는 필수입니다.
- `OPENAI_API_KEY`는 선택 사항이며, 설정하면 LLM planner가 위치 해석과 검색 질의 보강에 사용됩니다.

### 테스트 실행

예시 질의 테스트:

```bash
cd app
npm run test:examples
```

10문장 감사 테스트:

```bash
cd app
npm run audit:10
```

30문장 감사 테스트:

```bash
cd app
npm run audit:30
```

## 4. Repository

- GitHub: [Percyhwang/new_agentic_pattern](https://github.com/Percyhwang/new_agentic_pattern)
