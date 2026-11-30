# ELIO — Knowledge, at the speed of conversation.

ELIO is a voice-first knowledge discovery and learning platform combining conversational AI, live news and RSS discovery, Wikipedia concept graphs, OpenAlex/Crossref/Semantic Scholar research, Google Books, educational YouTube videos, Internet Archive collections, browser SpeechSynthesis, and SQLite persistence (`sql.js`).

No API keys are required to start or evaluate ELIO. When server-side credentials such as `GEMINI_API_KEY` are supplied, ELIO automatically enables live Gemini explanations, voice conversations, and automatic model failover.

---

## Quick Start (Docker Compose)

### 1. Start in Demo Mode (Zero API Keys Required)

Build and run the full container (Express backend + SQLite persistence + built Vite/React frontend) on port `3000`:

```bash
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000).

- **Persistent SQLite Volume:** Data (bookmarks, collections, reading history, voice learning sessions, and audio bookmarks) is stored at `/app/data/elio.db` inside the named volume `elio_data`, so state survives `docker compose down` and rebuilds.
- **Health Check:** `GET /api/health` verifies Express, SQLite readiness, active AI provider mode, and enabled integrations.

### 2. Enable Live Gemini & Optional Discovery Keys

Create a local `.env` file (excluded from Git via `.gitignore` and excluded from image layers via `.dockerignore`):

```bash
cp .env.example .env
```

Edit `.env` on the host:

```env
AI_PROVIDER=gemini
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.8-flash
GEMINI_FALLBACK_MODELS=gemini-3.5-flash,gemini-3.5-flash-lite
```

Optional keys you can also add to `.env` for expanded live discovery:
- `YOUTUBE_API_KEY` — live YouTube educational video search
- `GOOGLE_BOOKS_API_KEY` — higher quota for Google Books volumes
- `OPENALEX_API_KEY`, `CROSSREF_MAILTO`, `SEMANTIC_SCHOLAR_API_KEY` — scholarly research enhancement

Then start or recreate the container:

```bash
docker compose up --build -d
```

All API keys remain strictly server-side inside Express environment variables and are never exposed in frontend bundles.

### 3. Useful Docker Compose Commands

```bash
# View live server logs
docker compose logs -f elio

# Validate Compose syntax without building
docker compose config

# Stop container while preserving SQLite volume data
docker compose down

# Stop container and delete persistent SQLite volume
docker compose down -v
```

---

## Local Development

### Prerequisites

- Node.js 22+
- npm 10+

### Setup & Commands

```bash
# 1. Install dependencies
npm install

# 2. Optional: copy environment template (not required for Demo Mode)
cp .env.example .env

# 3. Start full-stack dev server (Express + Vite middleware on port 3000)
npm run dev

# 4. Run TypeScript type check
npm run lint

# 5. Run unit and API tests
npm test

# 6. Build production frontend & run production server
npm run build
npm start
```

---

## Continuous Integration

The workflow at `.github/workflows/docker.yml` validates `docker-compose.yml` syntax (`docker compose config --quiet`), builds the multi-stage `Dockerfile`, and runs an isolated container smoke check against `/api/health` with no API secrets configured.
