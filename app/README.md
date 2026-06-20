# AGE Restaurant Agent

React + Vite 프론트와 Express 백엔드를 함께 사용하는 AGE 식당 추천/예약 데모입니다.

## Local Dev

```bash
npm install
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:8787`

## Docker Deploy

`.env.example`을 복사해 `.env`를 만들고 `GOOGLE_PLACES_API_KEY`를 넣은 뒤 실행합니다.
`OPENAI_API_KEY`를 함께 넣으면 AGE가 규칙 파서 위에 LLM planner를 덧붙여 위치/메뉴 해석과 검색 질의 재작성을 보강합니다.

```bash
cp .env.example .env
docker compose up --build
```

- Frontend: `http://localhost:8080`
- Backend API: `http://localhost:8787`

종료:

```bash
docker compose down
```

## Example Test Run

```bash
npm run test:examples
```

LLM planner까지 포함한 30개 감사 실행:

```bash
npm run audit:30
```
