# Repository development guardrails

Authorized write target: RheyC12/business-automation-lab only. Original reference: Dalumat-Landing-Page and existing private automation projects (read-only reference if needed). All original repositories and local operational directories are read-only. Never connect to production or staging services or modify deployments, databases, credentials, DNS or account settings.

Before writes, verify working directory, origin and current branch. Work on feature/portfolio-demo and open a PR into main; do not merge, deploy or change visibility. If any target is uncertain, stop.

## Project-specific boundary

Never copy n8n database backups, credential exports, real leads, webhook URLs, live workflow IDs or account configuration. Default integrations must be local simulators. No messages or CRM writes to real accounts.

Use independently authored or explicitly publication-cleared source only; never import original Git history. Do not copy entire folders. Inventory filenames first; use an explicit safe allowlist for any reuse. Generate fresh fixtures, use local-only services, reject unsafe configuration, and avoid paid dependencies/services. Do not expose public demo credentials on a hosted instance.

## Acceptance criteria

- Lead intake, validation, qualification and deduplication
- Meeting agenda generation and structured output validation
- Customer support routing using deterministic AI-provider fixtures
- Retry, failure handling and simulated notification delivery

## Verification

- Malformed webhook payloads and duplicate event delivery
- Qualification rules and structured output validation
- Transient errors, retries and permanent failures
- No external delivery or paid AI calls during default tests

Preserve existing files and test history. Run applicable build, typecheck, lint, tests and dependency audit. Record actual pass/fail/skip results. Review tracked files, reachable history, screenshots, source ownership and limitations before recommending publication. Do not claim tests passed if they did not run.

Report exact commit, PR, CI links, modified files, working tree state, service access, isolation verification and remaining blockers.
