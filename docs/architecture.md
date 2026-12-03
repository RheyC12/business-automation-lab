# Architecture and API

```mermaid
flowchart LR
  UI[Responsive browser UI] --> API[Express loopback API]
  API --> V[Zod request validation]
  V --> O[Orchestrators and deterministic rules]
  O --> DB[(Isolated SQLite / memory default)]
  O --> AI[Deterministic mock provider]
  O --> SIM[Simulated CRM, mail, calendar, Notion, ticket]
```

## Execution model

The Express server accepts JSON on loopback, applies request-size limits, validates payloads with strict Zod schemas, and records each execution. The unique synthetic event ID is the persistence key. SQLite primary keys protect CRM and notification writes from repeated events. The application has no outbound HTTP client. `.data/` is the only permitted persistent DB location; the in-memory database is the default.

Failure simulator accepts `success`, `network`, `429`, `500`, or `invalid-payload`. Transient scenarios record bounded attempt history (three by default) without real waiting. Failure records go to `failed_jobs`; replay generates a successful local recovery event and removes the failed-job marker. No external side effect is replayed.

## API examples

Lead input: `POST /api/leads` with `submissionId`, `name`, `company`, `email`, `service`, `budget`, and `message`. Email must use a syntactically valid address; portfolio fixtures use `.test` domains. A repeated submission ID returns `deduplicated: true` and the original result.

Meeting input: `POST /api/meetings` with title, participant strings, notes, and objectives. `?malformed=true` is a development fixture for rejected structured output.

Support input: `POST /api/support` with ticket ID, fictional customer name, and message. Only statements found in the small fictional KB can be returned as an answer; unmatched requests are escalated.

Read APIs return at most 100 newest local rows. Output JSON and input are intended only for generated synthetic data; logs and UI do not contain secrets.
