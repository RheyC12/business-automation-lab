# n8n example (authored; not platform-verified)

`lead-intake.json` is an inactive, independently authored workflow with a synthetic webhook fixture, Code validation/normalization, and an HTTP Request node whose URL is intentionally unconfigured. It has no credentials, account IDs, active state, webhook URL, or production destination. No n8n instance is connected or modified by this repository. The example has not been imported or executed in n8n.

## Disposable local setup

1. Start this app locally with `npm ci` and `npm run dev`; the API binds to `127.0.0.1:3000`.
2. Use a fresh disposable local n8n instance. Import the JSON from **Workflows → Import from File**.
3. Inspect the Webhook and Code nodes. Keep the workflow inactive until reviewing it.
4. In the final HTTP Request node, configure a local URL such as `http://127.0.0.1:3000/api/leads` when n8n runs on the same host. If n8n runs in a disposable container, use a host bridge only if that isolated runtime can reach the host loopback service; never substitute a public or operational endpoint.
5. Use the synthetic request body below with `Content-Type: application/json`. The Code node outputs exactly the API lead fields; qualification, persistence, deduplication, and local mock receipt are performed by the app.
6. Inspect the response and node execution data in the disposable instance. Do not export credentials or activate a public webhook.

The app accepts reserved example email domains and rejects live email domains. Its API response is the `WorkResult` shape documented in `docs/architecture.md`. Platform execution remains unverified until someone runs these steps in a disposable n8n environment.

## Fixture

```json
{"submissionId":"lead-demo-0001","name":"Maya Chen","company":"Northstar Robotics","email":"maya@example.test","service":"AI automation","budget":"50k-plus","message":"A synthetic request for an initial workflow automation assessment."}
```
