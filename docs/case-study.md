# Engineering case study

## Problem

Workflow demos often hide duplicate delivery, invalid input, fragile AI output and failure recovery behind provider-specific tools. This lab shows the control points in ordinary code and makes all third-party effects safe to inspect.

## Design choices

- **Local-first:** Express on loopback with SQLite and no outbound connectors.
- **Explicit contracts:** Strict Zod schemas for webhook and structured assistant data.
- **Idempotency:** Event IDs are primary keys; CRM and simulated notices are written with `INSERT OR IGNORE`.
- **Explainability:** Lead score details and every processing step are visible.
- **Grounded assistant:** Mock output is deterministic and schema-checked; support answers cite only fictional KB content or escalate.
- **Recoverability:** Failure attempts and failed jobs are inspectable; replay uses a local successful fixture.

## Tradeoffs and limits

The example database favors clear SQLite constraints over a distributed queue. Retry timing is zero-delay and bounded for reproducibility; a production worker would use jitter, durable leases, observability and explicit provider idempotency. No real platform workflow execution is represented.

## Portfolio evidence

Local checks and CI results are reported in `verification.md`. n8n and Make.com are examples for independent setup, not verified imports. The dashboard is a real local interface, but screenshots are only evidence when captured from a running build and committed.
