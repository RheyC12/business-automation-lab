# Engineering case study

## Problem

Workflow demos can conceal duplicate delivery, invalid inputs, malformed AI output, transient service failures, and incorrect replay behind provider-specific setup. This lab makes those control points inspectable while keeping all systems and records synthetic.

## Design choices

- **Local-first boundary:** Express binds to numeric loopback. The built-in mock provider makes no outbound service calls. Persistence is memory-first, with an optional project-root `.data` SQLite file.
- **Idempotent ingestion:** Schemas normalize values before dedupe. Workflow-scoped IDs and canonical SHA-256 payload fingerprints distinguish identical retries from conflicting key reuse.
- **Atomic side effects:** The execution, simulated CRM/ticket record, and notification writes use SQLite transactions and idempotent primary keys. Fault-injection tests verify rollback.
- **Executable recovery:** A reusable retry executor invokes injected local service operations, classifies retryable and permanent errors, honors Retry-After, and records the actual delay schedule. Tests inject sleep and clock.
- **Real replay:** Dead-letter rows retain the original validated input. Conditional claims serialize replay; each attempt is audited. Recovery is recorded only when the original workflow reruns successfully, with side effects protected by the original event key.
- **Grounded assistant behavior:** Meeting output is validated for content, participants, and calendar dates. Support classification is explicitly a keyword heuristic; responses cite fictional KB entries or escalate.

## Tradeoffs and limitations

The simulator uses a single-process in-memory lock plus SQLite keys, not a distributed worker queue. Retry defaults are deliberately short for local demos; production systems need durable leases, jitter, monitoring, secret management, provider-specific idempotency, and carefully scoped network policy. SQLite uses Node 22's built-in experimental `node:sqlite` API. There are no real AI, CRM, email, calendar, Notion, SMS, or support platform integrations.

## Portfolio evidence

Actual local and GitHub Actions results are recorded in [verification.md](verification.md). The desktop and mobile dashboard screenshots use synthetic fixture data. n8n and Make.com artifacts are implementation examples only; platform execution was not verified.
