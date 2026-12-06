# Universal Semantic Decision Runtime (initial implementation)

Owner intent: Implement

Node 20+ ESM client for local KEV System One API. Three versioned shadow-mode policies: agent.supervision.v1, ush.compliance.v1, ambient.intent.v1. Threshold 0.90 is provisional, not calibrated for these tasks. No output authorizes execution or completion. USH requires deterministic and independent gates supplied by trusted upstream verifiers, never by user/model-generated evidence; either missing or failed blocks. Even both passing never grants acceptance. Audit callback excludes state and answers; caller must persist it durably. Caller provides unique request ID and trusted configuration.

## Run on Mac
Use existing resguard leases and GPU queue per Project-harness INFRA.md. Coordinate GPU usage before starting long-running services.

```sh
uv sync --extra serve
~/.claude/resguard/bin/gpu kev-decision uv run --extra serve python -m kev.serve --run jaredpalmer/kev-4b@v1.0 --port 8009
# Separate terminal, no model required for mocked tests:
node decision-runtime/test.mjs
```

Keep service bound to loopback; remote HTTPS endpoints require authentication using existing KEV_API_KEY configuration. No new credential needed for local service.

```js
import {evaluate} from './decision-runtime/runtime.mjs';
const r = await evaluate({policyId:'agent.supervision.v1',requestId:'run-123',state:{goal:'...',lockedSpec:'...',executionEvidence:'...'}},{apiKey:process.env.KEV_API_KEY});
console.log(r);
```

## Acceptance gates before production wiring
- Run Node mocked transport tests, then actual 0.8B and 4B Mac inference under the GPU queue.
- Compare held-out real labelled 3ER4 execution logs, USH review evidence and Ambient transcripts: per-policy precision, recall, coverage, Brier score, p50/p95 latency and adversarial inputs; calibrate thresholds on a separate set.
- Integrate in shadow mode only, first 3ER4, then USH and Ambient; never replace deterministic or independent verification.
- No generative model API calls, no model weights deployed and no production callers changed by this PR.
