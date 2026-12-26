# POST100 — real estate listing publishing automation

Phase 1 MVP. **The only website integration is a clearly labelled simulation
("Demo Website"). Nothing is published to any real website.**

## Run locally (macOS / Linux, no Docker)

Needs Node 22+, pnpm, [uv](https://docs.astral.sh/uv/) and a C compiler (to build Redis once).

```bash
python3 scripts/setup_env.py             # writes .env with random secrets
(cd services && uv sync --python 3.12)
(cd apps/web && pnpm install)
scripts/local-services.sh start          # MongoDB + Redis in ./.tools
(cd services && uv run python ../scripts/seed_demo.py)   # optional demo data
scripts/dev.sh                           # API, worker, scheduler, web
```

* Web: http://localhost:3100 · API docs: http://localhost:8100/docs
* Demo sign-in: see `.demo-credentials` (created by the seed script). The demo owner is
  also the platform super admin.
* Stop MongoDB and Redis: `scripts/local-services.sh stop`
* On Linux, install `mongod` yourself; the script downloads it only on macOS.

## Run with Docker Compose

```bash
python3 scripts/setup_env.py
docker compose up -d --build             # http://localhost:8080
# demo data (refused in production mode):
DOCKER_ENVIRONMENT=development docker compose up -d
docker compose exec api python /app/scripts/seed_demo.py
docker compose exec api cat /app/.demo-credentials
```

Set `PUBLIC_URL` in `.env` to the address users type, if it is not `http://localhost:8080`.

## Checks

```bash
cd services
uv run ruff check . ../scripts ../tests && uv run mypy api automation
uv run pytest                             # needs MongoDB and Redis running
uv run python ../tests/e2e/smoke.py       # needs the whole stack and demo data
cd ../apps/web
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Try the failure modes

Connect a Demo account and pick a **Simulation**:

| Value | What happens |
|-|-|
| `success` | publishes and verifies |
| `transient_error` | first attempt fails, retried with backoff |
| `rejected` | fails at once; Retry button |
| `verification_required` | pauses until you confirm (stands in for OTP/CAPTCHA) |
| `uncertain_submission` | connection "lost" after submit; verified, not resubmitted |

## Known limits of this phase

* No real website adapter yet. A generic browser adapter for sites without an API is
  ready and tested against a local test form ([adapters](docs/ADAPTERS.md)).
* No billing, e-mail (invitations use a temporary password) or
  password reset.
* Each user belongs to one organization.
* Failure screenshots are not captured yet.
* Plan limits are checked before writing, so simultaneous requests can overshoot by a little.
* Before going public: add TLS, back up MongoDB and `CREDENTIALS_ENCRYPTION_KEY`
  separately, and use `STORAGE_DRIVER=s3` (R2). Browser uploads to R2 need a bucket CORS
  rule allowing `PUT` from your web origin. Unfinished uploads are not yet cleaned up.

Docs: [plan](docs/PLAN.md) · [architecture](docs/ARCHITECTURE.md) ·
[database](docs/DATABASE.md) · [API](docs/API.md) · [adapters](docs/ADAPTERS.md)
