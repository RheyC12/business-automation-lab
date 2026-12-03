# Business Automation Lab

A planned collection of reproducible automation demonstrations for business intake, data processing and API integration.

**Portfolio development status:** Planning / implementation pending. No runnable demo or test results are claimed yet.

**Author:** Rhey Christian S. Verunque · [Portfolio](https://rheyverunque-portfolio.vercel.app/) · [GitHub profile](https://github.com/RheyC12)

## Intended stack

JavaScript/TypeScript, Node.js, JSON, n8n workflow examples, Make.com integration notes.

## Planned demonstration scope

- Lead intake, validation, qualification and deduplication
- Meeting agenda generation and structured output validation
- Customer support routing using deterministic AI-provider fixtures
- Retry, failure handling and simulated notification delivery

## Acceptance tests

- Malformed webhook payloads and duplicate event delivery
- Qualification rules and structured output validation
- Transient errors, retries and permanent failures
- No external delivery or paid AI calls during default tests

## Safety and publication boundaries

Never copy n8n database backups, credential exports, real leads, webhook URLs, live workflow IDs or account configuration. Default integrations must be local simulators. No messages or CRM writes to real accounts.

This independent portfolio repository must not connect to or modify any operational application or service. All default data is synthetic. Development, tests and screenshots must use isolated local or disposable CI environments. See [AGENTS.md](AGENTS.md) for implementation instructions.

## Delivery requirements

Before publication, add reproducible local setup, architecture and API/workflow documentation, meaningful automated tests and CI, synthetic screenshots where relevant, a security and history review, and accurate limitations. Replace this planning status only with verified implementation evidence. No license is granted at this stage.
