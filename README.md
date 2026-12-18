<p align="center">
  <img src="public/icon-512.png" width="96" height="96" alt="Safelink logo" />
</p>

<h1 align="center">Safelink</h1>

<p align="center">
  <strong>Strips tracking parameters from links and finds privacy-friendly frontends to open them in.</strong>
</p>

<p align="center">
  <a href="https://github.com/mouadlotfi/safelink/actions/workflows/ci.yml"><img src="https://github.com/mouadlotfi/safelink/actions/workflows/ci.yml/badge.svg" alt="CI status" /></a>
  <a href="https://nextjs.org"><img src="https://img.shields.io/badge/Next.js-16-black?logo=next.js" alt="Next.js version" /></a>
  <a href="https://docs.astral.sh/uv/"><img src="https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white" alt="Python 3.12" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-GPL--3.0-blue.svg" alt="License: GPL-3.0" /></a>
</p>

<p align="center">
  <a href="https://apps.obtainium.imranr.dev/redirect?r=obtainium://add/https://github.com/mouadlotfi/safelink"><img src="public/obtainium-badge.png" alt="Get it on Obtainium" height="64" /></a>
</p>

<p align="center">
  <strong>Status:</strong> actively maintained; hosted instance and self-hosting supported
</p>

---

<p align="center">
  <img src="public/screenshot.png" alt="Safelink screenshot" width="100%" />
</p>

---

## What it does

Safelink takes a link full of tracking junk and gives you back a clean one. Paste in a video, post, or track URL and it removes the tracking parameters, follows the shortener if there is one, and can point you at a frontend that does not log what you read. You can run it yourself or use the hosted instance.

## Why Safelink

A tracker-stripping extension removes parameters but leaves you on the original service. A frontend directory gives you alternatives but does not clean the link or check whether an instance is alive. Safelink does both in one request, keeps history in your browser, and can run the whole pipeline on your own server. The same backend serves the web app, the address-bar shortcuts, the REST API, and the Android client.

---

## Quick start

```bash
docker compose -f docker-compose.dev.yml up --build
```

Open the frontend at [http://localhost:3000](http://localhost:3000), the backend API at [http://localhost:8000](http://localhost:8000), or the API docs at [http://localhost:3000/api-docs](http://localhost:3000/api-docs). For a source checkout, see [Manual setup](#manual-setup).

---

## Features

- Strips tracking parameters with ClearURLs rules plus hand-written filters for TikTok, Facebook, Instagram, Spotify, and LinkedIn.
- Follows short-link redirects (`vt.tiktok.com`, `fb.watch`, `lnkd.in`, and Reddit share links) and reads canonical `<link>` tags when that is faster.
- Finds working alternative frontends by querying LibRedirect instances, checking them with live HTTP HEAD requests, and preferring curated mirrors.
- Cleans a single link, a pasted list, or a whole paragraph, leaving the surrounding punctuation untouched.
- Runs from the address bar in Firefox, Chrome, Chromium, and Edge, so you do not have to open the app first. Address-bar shortcuts always use this site's configured proxy.
- Stores per-browser Settings for a custom backend origin and switches the cleaned count between the backend's global total and your own local total.
- Keeps history and your personal cleaned count in browser `localStorage` with a quota safeguard and JSON export. The server does not store browsing history.
- Exposes a REST API at `/api/clean`, `/api/alt`, and `/api/stats` through the built-in proxy, with rate limiting for scripts and extensions.

---

## Stack

| Layer | Technology | Version | Purpose |
| :--- | :--- | :--- | :--- |
| Frontend framework | [Next.js](https://nextjs.org/) (App Router) | `16.2.11` | UI, client state, and proxy routes |
| UI library | [React](https://react.dev/) | `19.2.8` | Client-side UI |
| Styling | [Tailwind CSS](https://tailwindcss.com/) | `3.4.19` | Dark-mode styling |
| Frontend runtime | [Bun](https://bun.sh/) | `1.3.6` | Package manager, bundler, test runner |
| Backend framework | [FastAPI](https://fastapi.tiangolo.com/) | `>= 0.115.0` | Async REST API |
| Backend runtime | [Python](https://python.org/) | `>= 3.11` (`3.12` in Docker) | URL parsing and processing |
| Python tooling | [uv](https://docs.astral.sh/uv/) | Latest | Virtualenv and dependency manager |
| HTTP client | [httpx](https://www.python-httpx.org/) | `>= 0.28.0` | Async requests for redirects and instance probing |
| Data validation | [Pydantic](https://docs.pydantic.dev/) | `>= 2.10.0` | Request and response schemas |
| Database | [SQLite](https://sqlite.org/) | Python stdlib | Counts cleaned links |
| Containers | [Docker Compose](https://docs.docker.com/compose/) | v2 | Builds images and runs the stack |

---

## How it works

All URL work happens in the FastAPI backend. By default, the browser calls the Next.js proxy routes, which validate requests, apply rate limits, and forward to FastAPI. A browser can instead set a custom backend origin under Settings; in-app clean, alternative, and stats calls then go directly to that backend and bypass the Next.js rate limiter. Address-bar shortcuts and API docs always use this site's configured proxy.

```
Browser (React 19 / UI)
   │
   ▼
lib/api-client.ts (in-flight deduplication, 50s timeout)
   │
   ├─ default ──► Next.js routes (app/api/*)
   │                • rate limiting (IP / x-api-key)
   │                • URL validation (HTTP/HTTPS, max 8192 chars)
   │                ▼
   │              lib/url-service.ts (45s timeout)
   │                ▼
   │              FastAPI backend
   │
   └─ custom backend from Settings ──► configured FastAPI origin
                                          │
                                          ▼
backend/app/main.py -> backend/app/routes/
   │
   ▼
backend/app/lib/url_service.py (Pipeline orchestrator)
   ├─► url_expander.py (Resolves redirects, canonical tags, yt-dlp fallback)
   ├─► clearurls.py (Applies ClearURLs rules + platform tracker patterns)
   ├─► custom_frontends.py (Static overrides: Imginn, Invidious, Nitter, Redlib)
   └─► alternative_frontends.py (LibRedirect data.json + live HTTP HEAD probing)
   │
   ▼
backend/app/lib/stats.py (Atomic SQLite counter in safelink_stats.sqlite3)
```

> [!NOTE]
> The built-in proxy validates parameters and enforces rate limits before forwarding to FastAPI. A custom backend set in Settings receives browser requests directly, so that backend is responsible for its own limits.

### Rate limiting and client identity

These limits apply to the built-in Next.js proxy. A custom backend set in Settings is called directly and must enforce its own limits.

Unauthenticated requests are limited to 60 requests/minute; requests carrying a valid `x-api-key` get a separate 600 requests/minute limit. By default the unauthenticated bucket is shared (`"unknown"`), because `x-real-ip` and `X-Forwarded-For` are client-controlled and can be rotated to dodge the limit. If Safelink runs behind a reverse proxy or CDN that sets `x-real-ip` or appends the client address to `X-Forwarded-For`, set `SAFELINK_TRUST_PROXY=1` to key the bucket per client IP (`x-real-ip`, else the last `X-Forwarded-For` hop). Leaving it unset is safe but coarse: all unauthenticated clients share one 60 req/min bucket.

---

## Project structure

```
.
├── app/                  # Next.js App Router (pages, layout, proxy route handlers)
│   ├── api/              # JSON proxy routes: /api/clean, /api/alt, /api/stats
│   ├── go/               # Browser address-bar redirect routes
│   ├── opensearch/       # Search-engine discovery descriptions
│   ├── api-docs/         # Interactive API documentation page
│   ├── history/          # Cleaned URLs local history page
│   ├── info/             # Privacy & supported services documentation
│   └── settings/         # Custom backend and stats-source settings page
├── components/           # React UI components (UrlProcessor, HistoryView, SettingsView, Navigation, Toast)
├── lib/                  # Frontend utilities (api-client, preferences, history, clipboard, url-extract)
├── backend/              # FastAPI Python backend service
│   ├── app/
│   │   ├── main.py       # FastAPI application entrypoint and shared httpx lifespan
│   │   ├── routes/       # Route handlers (/clean, /alt, /stats)
│   │   └── lib/          # URL processing engine (url_service, expander, clearurls, etc.)
│   └── tests/            # Pytest test suite
├── mobile/               # Expo Android client (see mobile/README.md)
├── clearurls-rules.json  # Bundled ClearURLs ruleset fallback
├── data.json             # Bundled LibRedirect instances dataset fallback
├── docker-compose.yml    # Production compose (prebuilt GHCR images)
├── docker-compose.dev.yml # Local dev compose (builds from source)
├── docker-compose.backend.yml # Backend-only compose (GHCR image)
└── AGENTS.md             # Repository guidelines and architectural reference
```

---

## Manual setup

### Prerequisites
- [Bun](https://bun.sh) (`bun@1.3.6` or later)
- [Python](https://python.org) (version 3.11 or higher)
- [uv](https://docs.astral.sh/uv/)

### Backend

```bash
cd backend
uv sync --extra dev
uv run uvicorn app.main:app --reload --port 8000
```

### Frontend

In a separate terminal at the repository root:

```bash
echo 'SAFELINK_BACKEND_URL=http://localhost:8000' > .env.local
bun install
bun dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Both at once

After the setup above, one command starts the backend on port 8000 and the frontend on port 3000, prints both URLs, and stops both on `Ctrl+C` or when either process exits:

```bash
bun run dev:all
```

It checks that `node_modules` and the backend virtualenv exist, and prints the command to create whichever is missing.

On Windows, use PowerShell instead:

```powershell
bun run dev:all:win
```

The scripts live in [scripts/dev.sh](scripts/dev.sh) (bash) and [scripts/dev.ps1](scripts/dev.ps1) (PowerShell).

---

## Add Safelink to your browser

Safelink ships two address-bar shortcuts. **Clean URL** removes tracking parameters. **Privacy-friendly alternative** opens an alternative frontend when one exists, or the cleaned original URL when none does.

Use `https://safelink.mouadlotfi.com` for the hosted instance. For a self-hosted or local deployment, replace the hostname with your own.

### Firefox

1. Visit your Safelink site. Firefox discovers the search engines from the OpenSearch descriptions linked in the page.
2. Open the search field's engine menu and choose **Add Search Engine** for **Safelink Clean** or **Safelink Alternative**. The exact control depends on your Firefox layout, and you can also check **Settings → Search** after visiting the site.
3. Assign a keyword in **Settings → Search → Search Shortcuts**, such as `clean` or `alt`.
4. In the address bar, type the keyword, press Space, enter an HTTP or HTTPS URL, then press Enter.

### Chrome and other Chromium browsers

1. Open **Settings → Search engine → Manage search engines and site search**.
2. Under **Site search**, choose **Add**. Enter a name and shortcut, then use one of these URLs.

   | Name | Shortcut | URL |
   | --- | --- | --- |
   | Safelink Clean | `clean` | `https://safelink.mouadlotfi.com/go/clean?url=%s` |
   | Safelink Alternative | `alt` | `https://safelink.mouadlotfi.com/go/alt?url=%s` |

3. Save the site search. In the address bar, type its shortcut, press Space or Tab, enter an HTTP or HTTPS URL, then press Enter.

In Microsoft Edge, add the same URLs under **Settings → Privacy, search, and services → Address bar and search**. Menu names vary slightly between Chromium browsers.

To test locally, use `http://localhost:3000/go/clean?url=%s` and `http://localhost:3000/go/alt?url=%s`. Start both services first with `bun run dev:all`.

---

## REST API

The built-in proxy exposes `GET` and `POST` at `/api/clean`, `/api/alt`, and `/api/stats`, with open CORS (`Access-Control-Allow-Origin: *`). For request and response examples, use the [interactive API docs](https://safelink.mouadlotfi.com/api-docs), or open [http://localhost:3000/api-docs](http://localhost:3000/api-docs) locally.

A custom backend set in Settings receives in-app calls directly, so it must expose the same routes and response shapes. To host only that backend, run `docker compose -f docker-compose.backend.yml up -d` and terminate TLS plus rate limiting in front of it.

---

## Code conventions

See [AGENTS.md](AGENTS.md) for frontend/backend patterns, URL validation, and database rules.

---

## Testing

### Frontend (Vitest)

```bash
bun run test          # Vitest suite
bun run lint          # ESLint 9 flat config
bunx tsc --noEmit     # Typecheck TypeScript
```

### Backend (Pytest)

```bash
cd backend
uv run pytest         # Pytest suite
uv run ruff check .   # Ruff linter
uv run ruff format .  # Ruff formatter
```

---

## CI/CD

Work lands directly on `main`; larger features get a branch. `.github/workflows/ci.yml` does the rest:

- On pull requests: backend tests (`pytest`, `ruff`), frontend checks (`vitest`, `eslint`, `tsc`), and a dry-run Docker build.
- On pushes to `main`: the same tests, then CI builds multi-stage Docker images tagged with the commit SHA and pushes them to GHCR. It authenticates through Tailscale Workload Identity Federation.

---

## Environment variables

| Variable | Scope | Description | Default |
| :--- | :--- | :--- | :--- |
| `SAFELINK_BACKEND_URL` | Frontend | URL of the FastAPI backend service | `http://localhost:8000` |
| `NEXT_PUBLIC_WEBSITE_URL` | Frontend | Canonical site URL, used in API docs and metadata | `http://localhost:3000` |
| `API_KEYS` | Frontend | Comma-separated `x-api-key` values that get elevated rate limits | `None` |
| `SAFELINK_TRUST_PROXY` | Frontend | Set to `1` only when a reverse proxy/CDN sets `x-real-ip` or appends the client to `X-Forwarded-For`; unset means all unkeyed requests share one 60 req/min bucket | `unset` |
| `SAFELINK_STATS_DB` | Backend | Path to the SQLite statistics database | `backend/safelink_stats.sqlite3` |

---

## Contributing

1. Fork the repository and create a feature branch.
2. Make sure the frontend checks (`bun run test`, `bun run lint`, `bunx tsc --noEmit`) and backend checks (`uv run pytest`, `uv run ruff check .`) pass.
3. Follow the conventions in [AGENTS.md](AGENTS.md).
4. Open a pull request with a clear summary.

---

## License

GNU General Public License v3.0. See [LICENSE](LICENSE).
