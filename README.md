# ELIO — Explore anything. Understand everything.

ELIO is an AI-powered, voice-first knowledge discovery and learning platform designed to help curious minds explore topics through articles, news, videos, podcasts, research, and guided audio briefings.

> **Phase 1 Status:** Foundation, responsive UI (mobile + desktop), Wispr Flow-ready voice input experience, SQLite persistence via `sql.js` (pure JS/WASM — no Visual Studio or C++ build tools required on Windows), transparent demo dataset, and Docker Compose setup. No API keys are required to start or demonstrate ELIO.

---

## Quick Start (Docker Compose)

Run the full application (Express API + SQLite + built React client) with one command and **zero required API keys**:

```bash
docker compose up --build
```

Then open [http://localhost:3000](http://localhost:3000).

- SQLite data persists across restarts via the `elio_data` Docker volume (`/app/data/elio.db`).
- Health check endpoint: `GET /api/health`

To stop the container:

```bash
docker compose down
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

# 5. Run backend API & SQLite tests
npm test

# 6. Build production frontend & run production server
npm run build
npm start
```

---

## Voice-First & Wispr Flow Readiness

ELIO is designed around natural dictation:

- Every primary search surface features an accessible `VoiceInputButton` alongside the text field.
- Clicking the voice button focuses the search input immediately so **Wispr Flow** desktop/mobile dictation types seamlessly into ELIO using your system hotkey or dictation flow.
- Where supported by the browser, an optional Web Speech preview is also available, with clear `idle`, `listening`, and `error` states.
- No proprietary Wispr Flow SDK calls are fabricated or claimed in Phase 1.

---

## Demo Mode Transparency

All articles, research papers, news stories, audio briefings, and AI explanation previews in Phase 1 are clearly marked as **Demo Dataset / Sample** items so the platform can be evaluated reliably offline and without API secrets. Live Gemini synthesis, TTS audio, and external feeds belong to later phases.
