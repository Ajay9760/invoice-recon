<div align="center">

# Invoice Reconciliation Platform

**A data-driven invoice and payment reconciliation system built with Python, FastAPI, Pandas, and PostgreSQL.**

[![Python](https://img.shields.io/badge/Python-3.12+-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/API-FastAPI-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![PostgreSQL](https://img.shields.io/badge/Database-PostgreSQL_16-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Docker](https://img.shields.io/badge/Containerized-Docker-2496ED?logo=docker&logoColor=white)](https://www.docker.com/)
[![Tests](https://img.shields.io/badge/Tests-80-brightgreen)](#testing)

</div>

---

## Overview

The **Invoice Reconciliation Platform** automates the ingestion, validation, and reconciliation of invoice and payment data. It processes CSV datasets, standardizes and validates records, stores normalized data in a relational database, and applies a collection of reconciliation rules to identify inconsistencies and exceptions.

The project is designed around a reproducible synthetic-data workflow: the data generator creates invoices and payments and injects known anomalies, making it possible to exercise the reconciliation pipeline and compare detected exceptions with the generated test conditions.

> **Data notice:** The included generator produces synthetic data. No real customer, vendor, invoice, or payment information is required to run the project.

## Key capabilities

- **CSV ingestion** — accepts invoice and payment data for processing.
- **Data cleaning and validation** — standardizes text, parses dates and amounts, and accounts for unusable rows rather than silently discarding them.
- **Relational data model** — stores reference and transactional data across six tables.
- **Rule-based reconciliation** — applies 12 vectorized checks covering data quality, invoice/payment consistency, and orphan payments.
- **Exception tracking** — persists detected issues for inspection through the API.
- **Summary and trend endpoints** — exposes reconciliation summaries, exception records, invoice details, and trends.
- **Synthetic data generation** — creates repeatable datasets with injected anomalies for testing and experimentation.
- **Containerized setup** — runs the API, PostgreSQL database, and frontend through Docker Compose.

## Technology stack

| Area | Technologies |
|---|---|
| Language | Python |
| API | FastAPI, Uvicorn |
| Data processing | Pandas, NumPy |
| Persistence | SQLAlchemy |
| Database | PostgreSQL 16; SQLite supported by the backend |
| Validation / file ingestion | Python data-cleaning pipeline, `python-multipart` |
| Testing | Pytest, pytest-cov, HTTPX |
| Deployment | Docker, Docker Compose |
| Frontend | Separate application in `frontend/`, served through the Compose setup |

## Architecture

```text
                   ┌─────────────────────────┐
                   │       CSV inputs        │
                   │  Invoices & Payments    │
                   └────────────┬────────────┘
                                │
                                ▼
                   ┌─────────────────────────┐
                   │       FastAPI API       │
                   │ Upload / Generate /     │
                   │ Reconcile / Query       │
                   └────────────┬────────────┘
                                │
                                ▼
                   ┌─────────────────────────┐
                   │    Data preparation     │
                   │ Clean → Validate →      │
                   │ Resolve references      │
                   └────────────┬────────────┘
                                │
                                ▼
                   ┌─────────────────────────┐
                   │   Relational database   │
                   │ Vendors, Customers,     │
                   │ Tax, Invoices, Payments,│
                   │ Exceptions              │
                   └────────────┬────────────┘
                                │
                                ▼
                   ┌─────────────────────────┐
                   │ Reconciliation engine   │
                   │ 12 rule-based checks    │
                   └────────────┬────────────┘
                                │
                                ▼
                   ┌─────────────────────────┐
                   │ Exceptions & summaries  │
                   │ API results / trends    │
                   └─────────────────────────┘
```

### Processing flow

1. **Generate or upload data** — create a synthetic dataset or submit invoice and payment CSV files.
2. **Clean input records** — normalize text fields and parse date and monetary values. Unusable rows are counted and reported.
3. **Resolve references** — map incoming records to database entities such as vendors and customers.
4. **Persist records** — load reference and transactional data into the relational schema.
5. **Run reconciliation** — execute the configured validation and invoice/payment matching rules.
6. **Review results** — retrieve summaries, exceptions, invoice details, and trend information through the API.

## Database design

The application uses a six-table relational schema:

| Table | Purpose |
|---|---|
| `vendors` | Vendor reference records |
| `customers` | Customer reference records |
| `tax_rates` | Tax-rate reference data |
| `invoices` | Invoice records and monetary details |
| `payments` | Payment records associated with invoices |
| `exceptions` | Reconciliation and data-quality issues |

When a foreign-key reference cannot be resolved, the corresponding reference is stored as `NULL` and the issue is surfaced for reconciliation rather than being silently discarded.

## Reconciliation rules

The reconciliation engine implements the following 12 checks:

| # | Rule | What it detects |
|---:|---|---|
| 1 | `MISSING_VENDOR` | Invoice records without a valid vendor reference |
| 2 | `DUPLICATE_INVOICE` | Duplicate invoice records |
| 3 | `NON_POSITIVE_AMOUNT` | Invoice amounts that are zero or negative |
| 4 | `TAX_MISMATCH` | Inconsistent tax calculations or values |
| 5 | `TOTAL_MISMATCH` | Differences between expected and recorded invoice totals |
| 6 | `FUTURE_DATED` | Invoice dates later than the current processing date |
| 7 | `DUE_BEFORE_ISSUE` | Due dates earlier than invoice issue dates |
| 8 | `INVALID_CURRENCY` | Unsupported or invalid currency values |
| 9 | `UNPAID_OVERDUE` | Invoices that are overdue and unpaid |
| 10 | `OVERPAID` | Payments exceeding the invoice amount |
| 11 | `PARTIALLY_PAID_OVERDUE` | Overdue invoices with an outstanding partial balance |
| 12 | `ORPHAN_PAYMENT` | Payments that cannot be matched to an invoice |

The rules are implemented as vectorized data checks to process datasets using Pandas.

## Getting started

### Prerequisites

For a local Python setup:

- Python 3.12 or later
- pip

For the containerized setup:

- Docker
- Docker Compose

### 1. Clone the repository

```bash
git clone https://github.com/Ajay9760/invoice-recon.git
cd invoice-recon
```

### 2. Create and activate a virtual environment

**Windows PowerShell**

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

**macOS / Linux**

```bash
python3 -m venv .venv
source .venv/bin/activate
```

### 3. Install dependencies

```bash
python -m pip install -r requirements.txt
```

### 4. Run the test suite

```bash
python -m pytest --cov=app
```

The backend has **130 pytest tests** (run `python -m pytest -q` for the current count). The command also reports coverage for the `app` package.

### 5. Start the API

```bash
python -m uvicorn app.main:create_app --factory --reload
```

The API will be available at:

- API base URL: `http://localhost:8000`
- Interactive Swagger documentation: `http://localhost:8000/docs`

## Run with Docker Compose

Docker Compose starts the PostgreSQL database, API, and frontend.

```bash
docker compose up --build
```

Default local endpoints:

| Service | URL |
|---|---|
| Frontend | `http://localhost:4200` |
| Backend API | `http://localhost:8000` |
| Swagger UI | `http://localhost:8000/docs` |
| PostgreSQL | `localhost:5433` |

In Compose the web container serves the production build and proxies `/api/` to the API container, so the browser only talks to `http://localhost:4200`.

The Compose configuration maps host port `5433` to PostgreSQL's container port `5432`. Services inside the Compose network connect to the database using its service hostname and container port.

To stop the services:

```bash
docker compose down
```

To stop the services and remove the database volume (this permanently deletes the local database data):

```bash
docker compose down -v
```

## API workflow

The API exposes the following endpoints:

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/health` | Check API health |
| `POST` | `/data/generate?n=100000` | Generate a synthetic dataset |
| `POST` | `/data/upload` | Upload input data |
| `POST` | `/reconcile` | Run reconciliation rules |
| `GET` | `/summary` | Retrieve reconciliation summary |
| `GET` | `/exceptions` | Retrieve detected exceptions |
| `GET` | `/invoices/{id}` | Retrieve invoice details |
| `GET` | `/trends` | Retrieve trend information |

### Example: generate data and reconcile

Start the API, then use the interactive documentation at `http://localhost:8000/docs` or call the endpoints in sequence:

```text
POST /data/generate?n=100000
POST /reconcile
GET  /summary
GET  /exceptions
GET  /trends
```

The generator creates the synthetic invoice/payment data and injects anomalies into defined blocks. This provides a known generated dataset against which the rule results can be inspected.

## AI-assisted triage (human in the loop)

Each exception can get a suggested remediation (e.g. `REQUEST_CREDIT_NOTE`, `CHASE_PAYMENT`). The
suggestion is **only a proposal**: it is stored as `PENDING` and nothing in the reconciliation data
changes until a reviewer approves or rejects it.

| Endpoint | Purpose |
|---|---|
| `POST /exceptions/{id}/suggestion` | Ask the suggester for a remediation |
| `GET /suggestions?status=PENDING` | Review queue |
| `POST /suggestions/{id}/decision` | Approve or reject (needs `X-API-Key`) |
| `GET /metrics` | Prometheus metrics (requests, latency, suggestions, decisions) |

Guardrails:
- **Closed action set.** The model must answer with one of 7 actions; anything else is rejected.
- **Untrusted input.** Exception text can come from uploaded CSVs, so it is sanitised, sent as quoted data, and the system prompt tells the model not to follow instructions inside it.
- **Graceful failure.** No key, timeout or invalid reply falls back to the deterministic rule-based suggester (`source = fallback`); the request still succeeds.
- **Reviewer auth, fail closed.** Decisions need `X-API-Key` matching `REVIEWER_API_KEY`; if it is unset the endpoint returns 503.
- **One decision per suggestion.** A conditional update means two reviewers cannot both decide (second gets 409).
- **Stale on re-run.** `POST /reconcile` replaces all exceptions, so it also clears their suggestions.

Configuration: `REVIEWER_API_KEY` (required to approve/reject) and an optional LLM provider.
`LLM_PROVIDER` = `anthropic` | `gemini` | `rule_based`; if unset it uses Anthropic when `ANTHROPIC_API_KEY`
is set, else Gemini when `GEMINI_API_KEY` is set (free tier at aistudio.google.com), else rule-based.
`LLM_MODEL` overrides the default model (`claude-haiku-5-5` / `gemini-flash-latest`). Forcing a provider
without its key fails at startup instead of silently downgrading.

Evaluation: `python eval/run_eval.py` scores the rule-based baseline on 20 hand-labelled cases;
`python eval/run_eval.py --llm` scores whichever LLM the environment selects. The labels are judgement calls and the set is small,
so treat the score as a smoke test, not a benchmark.

## Deploy it (free, one service)

`Dockerfile.demo` builds the Angular app and bundles it with the API into **one image on one port**:
the app is served at `/` and the JSON API (plus Swagger at `/api/docs`) under `/api`. A `render.yaml`
blueprint is included.

**On Render (free plan):**

1. Push this repository to GitHub (it already is).
2. In the Render dashboard choose **New → Blueprint**, pick this repository and approve the plan.
3. Wait for the first build (a few minutes). Your app is at `https://<service-name>.onrender.com`.
4. Put that URL in the repository's **About → Website** field and in the line below.

**Live demo:** https://invoice-recon-datm.onrender.com (shared synthetic data; reviewer key `demo-reviewer`). The free plan sleeps after ~15 minutes idle, so the first request can take up to a minute.

The same image runs anywhere that runs a Docker container and provides `$PORT` (Hugging Face Spaces,
Fly.io, Railway, Cloud Run):

```bash
docker build -f Dockerfile.demo -t invoice-recon-demo .
docker run -p 8000:8000 -e REVIEWER_API_KEY=demo-reviewer -e DEMO_SEED=2000 invoice-recon-demo
# open http://localhost:8000
```

| Variable | Purpose | Demo value |
|---|---|---|
| `DATABASE_URL` | SQLAlchemy URL. The image default is SQLite in `/tmp`, so data is lost on restart | `sqlite:////tmp/recon.db` |
| `DEMO_SEED` | Generate and reconcile this many synthetic invoices at start-up when the database is empty | `2000` |
| `REVIEWER_API_KEY` | Key needed to approve or reject suggestions | `demo-reviewer` (public, change it for anything real) |
| `MAX_GENERATE` / `MAX_UPLOAD_MB` | Caps on `POST /data/generate` and on each uploaded CSV | `5000` / `2` |
| `CORS_ORIGINS` | Comma-separated browser origins, only needed if the UI is hosted on a different origin than the API | `http://localhost:4200` |
| `LLM_PROVIDER`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY` | Leave unset on a public server so suggestions come from the rule-based suggester and nobody can spend your LLM quota | unset |

What to know before you share the link:
- **The data is shared and synthetic.** Anyone can upload or reconcile, which replaces the data for every visitor, and it resets to the seeded set on every restart. That is fine for a demo and wrong for real financial data.
- **There are no user accounts.** The reviewer key only separates "can decide" from "can look".
- **The free plan is slow to wake up** and has limited memory, which is why the caps above exist.

## Web UI

The Angular app (`frontend/`, Angular 21, standalone components and signals) has four pages:

| Page | What it does |
|---|---|
| Summary | Invoice and exception counts by rule and severity |
| Exceptions | Filter by rule, page through results, and press **Get suggestion** on a row to ask for a remediation |
| Upload | Upload an invoices CSV and a payments CSV and reconcile |
| Review | Human review queue for AI suggestions: filter by status, add a note, **Approve** or **Reject** |

Run it (API on port 8000 first):

```bash
cd frontend
npm ci
npx ng serve          # http://localhost:4200
```

Try the review flow locally:

1. Start the API with a reviewer key: `REVIEWER_API_KEY=local-dev-key python -m uvicorn app.main:create_app --factory`
   (PowerShell: `$env:REVIEWER_API_KEY = "local-dev-key"` first).
2. Upload data (or `POST /data/generate`) and reconcile, then open **Exceptions** and press **Get suggestion** on a row.
3. Open **Review**, type the reviewer key, and approve or reject. A wrong key shows "Wrong reviewer key", and a suggestion someone else already decided shows "already decided".

UI behaviour worth knowing:
- The reviewer key is held in memory only. It is never written to `localStorage` and is gone after a reload.
- Approving or rejecting only records the decision on the suggestion. It does not edit any invoice or payment.
- Each exception row allows one suggestion per page visit. The API itself does not de-duplicate (see limitations).
- Controls are labelled, tables have captions, and results are announced through live regions. An automated axe-core scan (WCAG 2.1 A/AA, light and dark mode) reported no violations on all four pages.

## Testing

Run the full test suite:

```bash
python -m pytest --cov=app
```

To run tests against PostgreSQL, set `TEST_DATABASE_URL` before invoking pytest.

**Windows PowerShell**

```powershell
$env:TEST_DATABASE_URL = "postgresql+psycopg2://recon:recon@localhost:5433/recon"
python -m pytest
```

**macOS / Linux**

```bash
TEST_DATABASE_URL="postgresql+psycopg2://recon:recon@localhost:5433/recon" python -m pytest
```

The PostgreSQL test URL above assumes the repository's default Docker Compose database configuration is running and reachable on host port `5433`.

**Frontend unit tests** (Vitest via the Angular CLI, 21 tests):

```bash
cd frontend
npx ng test --watch=false
```

**End-to-end tests** (Playwright, real browser against the running API and `ng serve`):

```bash
cd e2e
npm ci
npx playwright install chromium
npx playwright test
```

The suggestion and review flow test only runs when `REVIEWER_API_KEY` is set in the shell running the tests **and** the API was started with the same value; otherwise it is skipped. Continuous integration (pull requests and pushes to `main`) runs the backend tests with a coverage gate, the frontend unit tests and a frontend build; the end-to-end suite is run locally.

## Project structure

```text
invoice-recon/
├── app/
│   ├── generator.py       # Synthetic invoice/payment data generation
│   ├── cleaning.py        # Input normalization and validation
│   ├── db.py              # Database schema and persistence
│   ├── rules.py           # Reconciliation rules
│   ├── pipeline.py        # Ingestion and reconciliation workflow
│   ├── main.py            # FastAPI application and endpoints
│   └── web.py             # Single-service wrapper: API under /api, Angular app at /
├── frontend/              # Frontend application
├── e2e/                   # End-to-end test assets
├── tests/                 # Automated tests
├── Dockerfile             # API container image (used by docker-compose)
├── Dockerfile.demo        # API + Angular in one image (used by render.yaml)
├── render.yaml            # Render blueprint
├── docker-compose.yml     # Local multi-service environment
├── requirements.txt       # Python dependencies
└── pytest.ini             # Pytest configuration
```

## Design considerations and current limitations

- **Synthetic data:** the generator creates artificial records and injected anomalies. A reported 100% detection rate against generated anomalies means the rules detected the generator's defined cases; it should not be interpreted as 100% recall on real-world financial data.
- **Monetary precision:** amounts use `NUMERIC(14,2)` and comparisons use a tolerance of `0.02`.
- **No currency conversion:** values are validated, but the system does not convert amounts between currencies.
- **Authentication:** authentication is not currently implemented.
- **CORS:** the configured frontend origin is `http://localhost:4200`.
- **Duplicate suggestions:** `POST /exceptions/{id}/suggestion` creates a new suggestion on every call. The UI prevents a second click per page visit, but calling the API directly (or reloading the page) can queue several pending suggestions for one exception.
- **Reviewer identity:** a single shared `REVIEWER_API_KEY` gates decisions. It proves the caller is a reviewer, not which reviewer; decisions are not attributed to a user.

These constraints describe the current implementation and should be considered before using the project with production financial data.

## Potential future improvements

- Add authentication, authorization, and role-based access control.
- Add currency conversion with explicit exchange-rate sources and effective dates.
- Introduce configurable reconciliation rules and tolerances.
- Add audit history for uploads, reconciliation runs, and exception resolution.
- Add production-oriented observability, structured logging, and operational metrics.
- Expand validation with representative, anonymized real-world datasets.

## Contributing

Contributions and suggestions are welcome.

1. Fork the repository.
2. Create a feature branch: `git checkout -b feature/your-change`.
3. Make your changes and add or update tests.
4. Run the test suite: `python -m pytest --cov=app`.
5. Open a pull request with a clear description of the change.

## License

No license is currently specified in the repository. Unless a license is added, the default copyright rules apply; users should not assume the project is available for unrestricted reuse.

---

<div align="center">

**Built to make invoice and payment inconsistencies easier to identify, inspect, and investigate.**

[Repository](https://github.com/Ajay9760/invoice-recon) · [API Documentation](http://localhost:8000/docs)

</div>
