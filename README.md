# Business Automation Lab

[![CI](https://github.com/RheyC12/business-automation-lab/actions/workflows/ci.yml/badge.svg)](https://github.com/RheyC12/business-automation-lab/actions/workflows/ci.yml)

An independently authored, local-first portfolio lab for engineering reliable business automations. All inputs are synthetic; CRM, email, calendar, Notion, support, and external API integrations are local simulations. The deterministic meeting assistant is a fixture provider, not a real LLM.

**Author:** Rhey Christian S. Verunque · [Portfolio](https://rheyverunque-portfolio.vercel.app/) · [GitHub](https://github.com/RheyC12)

## Run locally

Requires Node.js 22 and npm. The default database is in-memory and the server binds to `127.0.0.1`.

```sh
npm ci
npm run dev
```

Open <http://127.0.0.1:3000>. The sample buttons use only `.example.test` identities. To persist a local database, create `.data/` and set `DB_PATH=.data/demo.sqlite`. The app rejects database paths outside `.data/` and rejects non-loopback `HOST` values.

## Workflows

| Demonstration | Engineering behavior |
| --- | --- |
| Lead management | Strict Zod validation, explainable budget/message/service scoring, event deduplication, idempotent local CRM and notification writes |
| Meeting assistant | Deterministic fixture output, schema-validated summary, agenda and actions; simulated Google Calendar, Notion and Gmail |
| Customer support | Intent/priority routing, fictional knowledge base, grounded answer, escalation when no source supports an answer |
| Failure recovery | Controllable success, network, 429, 500 and invalid-payload scenarios; bounded retry count, dead-letter inspection and controlled replay |

See [architecture and API](docs/architecture.md), [n8n imports](n8n/README.md), [Make.com guide](make/README.md), and [case study](docs/case-study.md).

## API

- `GET /api/health`
- `POST /api/leads`, `/api/meetings`, `/api/support`
- `POST /api/failures` with `{ "scenario": "429" }`
- `GET /api/events`, `/api/crm`, `/api/notices`, `/api/tickets`, `/api/failed_jobs`
- `POST /api/replay/:id` for a failed synthetic job

API and UI payloads are synthetic. Malformed JSON and invalid inputs produce error responses and execution records. No outbound requests are made by the server.

## Verify

```sh
npm run lint
npm run typecheck
npm test
npx playwright install chromium
npm run test:browser
npm run build
npm audit
```

CI runs the same checks with Node 22. The screenshot below was captured from the local synthetic dashboard using Playwright. See [verified results](docs/verification.md).

![Local synthetic lead workflow dashboard](screenshots/dashboard.png)

## Safety boundary and limitations

- Loopback-only HTTP listener; dedicated synthetic SQLite schema; in-memory by default.
- No credentials, public webhooks, real customers, messages, CRM writes, paid AI calls, production endpoints, or business service connections.
- Retry backoff is represented by deterministic attempt history with zero wait to keep runs and tests controllable.
- Replay marks the failed job recovered through a successful local mock event; it does not invoke an external system.
- n8n and Make.com files are authored examples and documentation. They have not been imported or executed in either platform.
- Future real integrations require an explicit, separately secured deployment and provider configuration; this repository does not implement them.

## Publication status

Implementation is on `feature/portfolio-demo` with local verification and GitHub Actions passing; the pull request is open for review. No license is granted by this repository.
