# Make.com equivalent (design guide)

This mapping is documentation only; no Make scenario has been created or run. Make.com cloud scenarios cannot directly reach an ordinary `127.0.0.1` endpoint on a developer machine. Do not expose this portfolio API publicly or add a tunnel for this example. Only a separately disposable local/on-prem runner with a verified route to the loopback app could exercise the mock endpoint. No Make account is connected.

| Order | Make module | Configuration |
| --- | --- | --- |
| 1 | Webhooks → Custom webhook | Synthetic lead JSON: submissionId, name, company, email, service, budget, message |
| 2 | JSON → Parse JSON | Validate required fields and allowed budget enum; reject on missing values |
| 3 | Tools → Set variable | Explainable budget + message detail + automation service points |
| 4 | Data store → Check existence | Key on submissionId; route repeated keys to a dedupe response |
| 5 | Router | High ≥70, medium ≥50, otherwise low; preserve score reason |
| 6 | HTTP → Make a request (local mock) | Only for an isolated local runner that can reach the app; cloud-hosted Make cannot call ordinary localhost. No URL stored here |
| 7 | Data store → Add/replace a record | Store synthetic CRM result using submissionId key |
| 8 | Error handler → Break / Resume | Bounded retries for transient errors; dead-letter permanent failures |

Example JSON fixture:

```json
{"submissionId":"lead-demo-0001","name":"Maya Chen","company":"Northstar Robotics","email":"maya@example.test","service":"AI automation","budget":"50k-plus","message":"A synthetic request for an initial workflow assessment."}
```

Meeting equivalent: webhook → parse and schema-check deterministic fixture → JSON aggregate → simulated Calendar/Notion/Gmail destinations. Support equivalent: webhook → intent router → fictional KB lookup → response only on match, else human review. Do not configure live delivery for these portfolio examples.
