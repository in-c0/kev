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

## Live benchmark and handoff

After starting the model, run:

```sh
KEV_CHECKPOINT=jaredpalmer/kev-4b@v1.0 node decision-runtime/benchmark.mjs
KEV_CHECKPOINT=jaredpalmer/kev-4b@v1.0 node decision-runtime/benchmark.mjs /path/to/held-out.jsonl
```

The default three examples are synthetic connectivity/smoke examples, not accuracy evidence. The optional JSONL uses one object per line containing policyId, state, optional trusted gates, and labels keyed by question ID (boolean for noul, option name for choice). The runner reports per-question accuracy and Brier score, per-policy status counts, backend failures and p50/p95 wall latency. The checkpoint environment variable is a caller-supplied label, not independently attested. Capture actual /v1/models metadata and model revision in live evidence. No real logs are included or uploaded. Additional precision/recall and calibration analysis is required before production.

## Compact USH contract / implementation boundary

- Canonical policy: Project-harness SPEC-HARNESS.md blob ffb2b972c5d5636a44698d1f1512d9ee5d8c4256; existing host adapter harness/ush_host.mjs remains authoritative.
- Owner's high-level implementation intent: "Implement". Low-level proposals (Node ESM client, provisional 0.90 threshold, three versioned policies, shadow-only) are not represented as separately approved or production-enforced.
- MUST NOT confer execution, merge, deployment or completion authority; MUST reject missing/failed hard gates and malformed or truncated model responses; MUST preserve private state out of audit metadata; MUST abstain or report failure, never invent confidence.
- Local transport and mocked HTTP benchmark checks passed with repository blob hashes matched. Independent reviewer and actual model/Mac evidence remain outstanding. Do not change or bypass host receipts or USH signatures. Do not start a separate scheduler.
- Host-enabled implementation agent handoff: review this draft against the contract; run exact Node tests, live smoke on 0.8B and 4B serially through resguard; evaluate locked labelled samples, independently verify, then wire shadow-only consumers to existing host registry/receipt interfaces. Do not claim delivery without host ACK, nor merge/deploy until applicable gates pass.
