# Three-minute demo: use real receipts, not reenacted results

Record at 1080p with a readable terminal/font. Hide account menus, notifications, paths outside the repository, and environment values. Capture short clips from the real commands below, trim dead time, and keep the runtime/outcome on screen. Do not show raw snapshots, `.omega/`, draft files, personal paths or full Tirion transcripts. Target 2:55 and verify the exported link while signed out.

## Prepare fresh evidence

From a clean checkout with existing dependencies installed, choose fresh output names (the review and recovery must be at the same local `HEAD` for their job IDs to match):

```sh
npm test
RELEASE_SHA=$(git rev-parse HEAD)
REVIEW=runs/video-review-01
RUN=runs/video-recovery-01
node engineering.js --review --public-read --quality-revision "$RELEASE_SHA" \
  --input fixtures/synthetic.csv --split 120 --out "$REVIEW"
npm run dry-recovery -- "$RUN"
set -- "$REVIEW"/*/workflow.json
[ "$#" -eq 1 ] && test -f "$1" && \
  (set -C; node dashboard.js "$RUN" "$1" benchmark-historical.json > "$RUN/morning.html")
```

First check out the published revision you intend to show and verify the completed Sonar check belongs to that exact SHA. The quality adapter requires a check completed within 24 hours. If the check is stale or unavailable, use the already-recorded receipt for its own revision, clearly labelled **historical live read**, and generate a dashboard without live quality evidence for the fresh run. Never paste in a sample response.

Capture the opt-in live synthetic triage separately from deterministic recovery. With the [offline-only local server](README.md#opt-in-local-triage) running, use fresh directories for the two thresholds:

```sh
ollama list && ollama show qwen3:4b
npm run triage -- --local-model qwen3:4b --input fixtures/synthetic.csv --split 120 --min-delta 5 --out runs/video-alert-01
npm run triage -- --local-model qwen3:4b --input fixtures/synthetic.csv --split 120 --min-delta 8 --out runs/video-abstain-01
```
 Show only a successful result’s status and receipt IDs; if inference fails, label the failure and do not substitute a scripted provider. No part of this runbook reruns or changes the December 20 evidence.

| Time | Show | Suggested narration |
|---|---|---|
| 0:00–0:20 | Title, dashboard executive cards | “An on-call engineer needs to know what moved, whether the evidence agrees, and what needs attention—not an unsupported root-cause claim.” |
| 0:20–0:50 | Tirion's targeted code change at `297c877`, and `npm test` summary. Use `git show --stat 297c877` and `git show 297c877 -- engineering.js test/engineering.test.js`. | “Tirion fixed a workflow bug: a passing check used to leave a review-looking state with no task. Now the distinct no-action decision is tested.” |
| 0:50–1:25 | Show a successful live triage run if available; expand synthetic alert and abstention explanations. | “The two Omega agents hand off the independently checked result, then verify both receipts. The replay computes the numbers; the model does not diagnose the incident.” |
| 1:25–1:50 | Exact published SHA in GitHub checks/SonarQube; brief receipt and `NO_ACTION` in the dashboard. | “Omega consumed the real SonarQube check through GitHub and recomputed its decision for this SHA. A passing check needed no Tirion task.” |
| 1:50–2:20 | Real `npm run dry-recovery` command and its JSON output. | “The drill stops its own worker after case two checkpoints. Restart skips case one, reuses case two's exact investigator receipt, and verifies final integrity.” |
| 2:20–2:45 | Dashboard benchmark panel and timeline. | “On a historical 270-case RE2 cohort: 99.44% alert precision, 66.30% coverage and 65.93% all-case service match. Adaptive MAD did not improve aggregate results; CPU alone misses delay and packet-loss evidence.” |
| 2:45–2:55 | Decision card, then the recorded December 20 summary. | “This saves review time while keeping publication and merge human-controlled. The earlier six elapsed hours included scheduled waits and real artifact audits, not six hours of processing.” |

Do not show or claim a model-produced patch, proposal validation pass or new main gate unless you have the matching real evidence. The video, visibility check and submission are owner actions.
