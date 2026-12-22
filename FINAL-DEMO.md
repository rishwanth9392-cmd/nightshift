# Three-minute demo: use real receipts, not reenacted results

Record at 1080p with a readable terminal/font. Hide account menus, notifications, paths outside the repository, and environment values. Capture short clips from the real commands below, trim dead time, and keep the runtime/outcome on screen. Do not show raw snapshots, `.omega/`, draft files, personal paths or full Tirion transcripts. Target 2:55 and verify the exported link while signed out.

## Prepare fresh evidence

From a clean checkout with existing dependencies installed, choose fresh output names (the review and recovery must be at the same local `HEAD` for their job IDs to match):

```sh
npm test
PR_SHA=6589d4d3cebe77e8b7c9f6f4425ebf614b749d77
REVIEW=runs/video-review-01
RUN=runs/video-recovery-01
node engineering.js --review --public-read --quality-revision "$PR_SHA" \
  --input fixtures/synthetic.csv --split 120 --out "$REVIEW"
npm run dry-recovery -- "$RUN"
set -- "$REVIEW"/*/workflow.json
[ "$#" -eq 1 ] && test -f "$1" && \
  (set -C; node dashboard.js "$RUN" "$1" benchmark-historical.json > "$RUN/morning.html")
```

The 24-hour freshness window is intentional. Recheck the PR head before filming. If the command now reports stale/unavailable evidence, use the genuine December 21 recorded result from IMPLEMENTATION-STATUS.md or the private `runs/release-live-pr1` journal with that run's matching recovery report. Label it **historical live read**, never a fresh pass. If a newly published SHA has a completed passing check, use its actual full SHA and retain the new receipt. Never paste in a sample response.

| Time | Show | Suggested narration |
|---|---|---|
| 0:00–0:20 | Title, dashboard executive cards | “An on-call engineer needs to know what moved, whether the evidence agrees, and what needs attention—not an unsupported root-cause claim.” |
| 0:20–0:50 | Tirion's targeted code change at `297c877`, and `npm test` summary. Use `git show --stat 297c877` and `git show 297c877 -- engineering.js test/engineering.test.js`. | “Tirion fixed a workflow bug: a passing check used to leave a review-looking state with no task. Now the distinct no-action decision is tested.” |
| 0:50–1:25 | Expand both synthetic results; show investigator and verifier receipts, CPU medians, and abstention. | “Omega governs two independent computations. The synthetic queue exhibits one qualifying CPU symptom and one abstention. Neither is a causal diagnosis.” |
| 1:25–1:50 | PR #1 exact SHA in GitHub checks/SonarQube; brief receipt and `NO_ACTION` in the dashboard. | “Omega consumed a real SonarQube result through GitHub and recomputed the decision for this published SHA. No actionable finding was returned, so no Tirion task was dispatched. This does not certify the local revision.” |
| 1:50–2:20 | Real `npm run dry-recovery` command and its JSON output. | “The drill stops its own worker after case two checkpoints. Restart skips case one, reuses case two's exact investigator receipt, and verifies final integrity.” |
| 2:20–2:45 | Dashboard benchmark panel and timeline. | “On a historical 270-case RE2 cohort: 99.44% alert precision, 66.30% coverage and 65.93% all-case service match. Adaptive MAD did not improve aggregate results; CPU alone misses delay and packet-loss evidence.” |
| 2:45–3:00 | Decision card, then the recorded December 20 summary. | “This saves review time while keeping publication and merge human-controlled. The earlier six elapsed hours included scheduled waits and real artifact audits, not six hours of processing.” |

Do not show or claim a model-produced patch, proposal validation pass or new main gate unless you have the matching real evidence. The video, visibility check and submission are owner actions.
