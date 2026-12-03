# Architecture and API

```mermaid
flowchart LR
  UI[Responsive dashboard] --> API[Express loopback API]
  API --> V[Zod validation and normalization]
  V --> F[Canonical fingerprint and scoped event key]
  F --> R[Mock service retry executor]
  R --> TX[Atomic SQLite transaction]
  TX --> CRM[Simulated CRM and notices]
  TX --> H[Execution history and failed-job queue]
  H --> RP[Validated-input replay with replay audit]
  V --> AI[Deterministic meeting provider]
  V --> KB[Keyword heuristic and fictional KB]
```

## Execution and idempotency

Each workflow validates and normalizes its payload before deduplication. An event ID is scoped by workflow (`lead:<submissionId>`, `support:<ticketId>`, and corresponding meeting/failure keys). A SHA-256 fingerprint is calculated from recursively key-sorted canonical JSON. Identical retries return the stored result; reusing a key for a different normalized payload returns HTTP 409. An in-process keyed lock coalesces concurrent calls, and SQLite primary keys keep CRM, notification, ticket, and event rows singular.

Lead event, simulated CRM row, and simulated notification row are committed in one SQLite transaction. Support ticket and event state also commit together. If a local write fails, the transaction rolls back; the failed execution and failed-job row are recorded separately as retryable processing failures. Zod validation and malformed mock service payloads are permanent failures. Permanent failures cannot be replayed.

Inputs and outputs are stored in the project-scoped SQLite database; public execution/history responses redact secret-like values. The UI renders escaped strings or uses `textContent` for JSON payloads. Email validation accepts reserved example domains only (`.test`, `.example`, `.invalid`, and `example.com/.net/.org`).

## Retry executor

`executeWithRetry` calls an injected service operation, validates its response, and records actual attempt outcomes. Retryable network errors, HTTP 429, and HTTP 500 use bounded exponential backoff (40 ms base by default, maximum 30 seconds, three attempts by default). HTTP 429 honors a numeric or HTTP-date `Retry-After` value, bounded by the same maximum delay. Malformed response payloads fail permanently. Sleep and clock functions are injectable; tests use local operations and deterministic timing. No external network calls are made.

Failure fixture scenarios include `success`, `network`, `429`, `500`, `invalid-payload`, `recover` (transient failure followed by success), and `replay-once` (initial exhaustion, successful replay). Actual per-attempt results and scheduled delays are retained in event history.

## Replay state

Replay loads the original canonical, validated workflow input and configuration. A SQLite conditional update claims a replay number and creates the audit row atomically, preventing duplicate concurrent replay. Success is reported only after the original workflow operation succeeds and its event plus side effects commit. Failed replay attempts leave the job available and add an audit record. Successful CRM and notification writes remain keyed by the original event ID. Permanent validation failures are rejected. Replaying an already recovered event returns `already_recovered` without new side effects.

## Security and configuration

The server binds only to numeric loopback (`127.0.0.1` or `::1`), rejects non-loopback Host headers, and requires mutation Origin to match the loopback Host. JSON request bodies are limited to 20 KB; Zod schemas also bound every field and collection. Production mode and known external-service credentials/endpoints are rejected. There is no outbound HTTP client, paid model provider, email sender, SMS sender, or CRM connector.

Storage is in-memory by default. Optional `DB_PATH` must name a direct SQLite-file child of `<verified-project-root>/.data/`; absolute paths, traversal, nested paths, symlinked `.data`, symlinked/hard-linked DB files, and other extensions are rejected. `.data/` is dedicated synthetic storage. Never point it at an operational database.

## API

- `GET /api/health`
- `POST /api/leads`: `submissionId`, `name`, `company`, reserved example `email`, `service`, `budget`, `message`.
- `POST /api/meetings`: optional `meetingId`, title, participant list, notes, objectives.
- `POST /api/support`: `ticketId`, customer, message.
- `POST /api/failures`: `failureId` plus one allowed scenario.
- `POST /api/replay/:scopedEventId`: replays a retryable failed workflow; returns `recovered`, `replay_failed`, `replay_in_progress`, `already_recovered`, or a permanent failure status.
- `GET /api/events`, `GET /api/events/:scopedEventId`, `/api/crm`, `/api/notices`, `/api/tickets`, `/api/failed_jobs`, and `/api/replay_audit`.

Execution responses use `WorkResult`: scoped `id`, workflow `kind`, status, redacted input, normalized input fingerprint, output, ordered steps, cumulative attempts, duplicate/permanent flags, and creation time. n8n/Make examples are authored documentation; neither platform was connected or executed.
