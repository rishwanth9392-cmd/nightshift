# Local engineering demo

Use a clean checkout, Node ≥22.18, and private local disk. Install once with `npm ci --ignore-scripts --no-audit --no-fund`. All destinations below are **fresh**; change names on subsequent demonstrations. Do not run the drill in an unattended session’s directory.

```sh
npm test
npm run dry-recovery -- runs/demo-recovery-01
(set -C; node dashboard.js runs/demo-recovery-01 > runs/demo-recovery-01/morning.html)
```

The single recovery command runs a two-case synthetic queue. It waits for the second investigator checkpoint, kills its own child, restarts, asserts that the first case was skipped and that the second reused the exact receipt, and finishes the queue’s integrity audit. Show the printed receipt and the `skipped` entry in `queue-events.jsonl`. In `replays/case-2/events.jsonl`, show the same investigator receipt on `completed` before the stop and `reused` after restart. Open `morning.html` locally and expand both investigations. Synthetic findings are symptoms, not real incidents. The HTML has no script, external assets or analytics. Operator-supplied workflow or benchmark evidence is optional: `node dashboard.js RUN WORKFLOW_JSON SCORE_JSON`; use `-` for an omitted workflow. Review identifiers before sharing.

## Revision-specific decision

```sh
node engineering.js --review --input fixtures/synthetic.csv --split 120 --out runs/review-demo-01 --snapshot "$SNAPSHOT"
```

`SNAPSHOT` must be a private GitHub check-runs response under `runs/`, `NIGHTSHIFT_OUTPUT_ROOT`, or a private absolute `NIGHTSHIFT_SNAPSHOT_ROOT` configured by the operator. An offline pass cannot authorize action. Show the attempt’s `workflow.json`, not raw snapshots or `.omega/`. A missing or wrong check should **not** be represented as success. To request the live read, replace `--snapshot "$SNAPSHOT"` with `--live`; use an already authorized read-only token via the environment, not in source or command arguments. No check is submitted. Retrying the same job at the same revision creates a new attempt, revalidates replay artifacts and checks quality anew.

## Bounded Tirion handoff (conditional; not a scripted success)

Only after a live failed check produced a task: inspect its fixed template and full revision. From the unchanged base checkout set `BASE=$(pwd -P)`, `SHA=$(git rev-parse HEAD)`, and `ATTEMPT` to the absolute attempt directory. Prepare a fresh sibling worktree; the original checkout stays untouched.

```sh
git worktree add -b review/runbook-01 ../nightshift-runbook-01 "$SHA"
(cd ../nightshift-runbook-01 && node "$BASE/operator-handoff.js" --operator-review "$ATTEMPT")
```

Run the second command only yourself from a terminal, with an approved no-cost Tirion provider already configured. The launcher verifies a linked clean worktree, re-fetches the live check, consumes one attempt, denies all tools/subagents, allows one model request, and sets a 60-second CLI timeout. No shell text is generated from issue data. A failure stays pending; do not re-label it as a completed task. Inspect the private text draft; no file is edited automatically. If the proposed runbook improvement is warranted, apply it yourself to `DEMO-GUIDE.md` and commit on the review branch. From the base repeat `engineering.js --review ... --live --proposal FULL_CHILD_SHA`. A missing child check is not a pass. External publication and merge are separate human decisions, outside this workflow.

## Offline method comparison

```sh
(umask 077; set -C; node compare.js predict "$NIGHTSHIFT_QUEUE_MANIFEST" > "$PREDICTIONS")
(umask 077; set -C; node compare.js score "$PREDICTIONS" "$TRUTH" > "$SCORES")
```

Set the manifest variable to an approved absolute path. Use fresh private files for predictions and scores. Prepare version-1 truth separately: `queueKey`, `partition`, and `cases` with unique `id`, `service` and optional `application` and `fault`. Establish the queue key from the independently verified numbered input digests, splits and thresholds. Never give truth to an investigator. Historical observations are not held-out validation.
