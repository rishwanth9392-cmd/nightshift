# Overnight readiness: conditional, not authorized to launch

1. Check the intended local commit and clean tree. Run `npm test` and the separate recovery drill in DEMO-GUIDE.md. Use only private local storage with adequate disk, power, and no system sleep.
2. Review the entire queue for redistribution rights, sanitized CPU inputs, real work, known split times, no labels, and no overlapping or cloned incidents. The preflight checks distinct input bytes, not semantic independence or total wall time. Time a representative separate batch; do not pad a short queue or relabel waiting as investigation.
3. Set `NIGHTSHIFT_QUEUE_MANIFEST` to the exact absolute authorized manifest, `NIGHTSHIFT_INPUT_ROOT` to the existing absolute private directory containing the sanitized CSVs, `NIGHTSHIFT_OUTPUT_ROOT` to an existing private output parent, and `RUN` to a fresh child. Check the actual queue **without starting it**:

```sh
node overnight.js --preflight --queue "$NIGHTSHIFT_QUEUE_MANIFEST"
```

4. Only after explicit launch approval, on macOS:

```sh
caffeinate -i node overnight.js --continuous --queue "$NIGHTSHIFT_QUEUE_MANIFEST" --out "$RUN"
```

This mode starts the next job immediately, never sleeps to reach a target duration, and stops at queue exhaustion. One attempt per job per invocation; failures do not spin. It audits between jobs once five minutes have elapsed and at the end; a long single job may extend that interval. `processingSeconds` measures time spent in jobs, `waitingSeconds` explicit schedule sleeps (zero in continuous mode), and `elapsedSeconds` includes auditing and overhead for this invocation. They are not cumulative over restarts. Queue preflight time precedes the session clock. The compatibility `--six-hours` schedule spaces work intentionally; do not use it as evidence of six processing hours.

5. On interruption, restart the identical command and inspect the distinct session ID, saved checkpoints and exact receipt reuse. Do not add separate sessions to claim an uninterrupted run. Inspect audit gaps, failures, artifact digests, actual start/end and duration before calling a session qualifying. Generate HTML privately as in DEMO-GUIDE.md. Never publish the entire output directory.

## Release workload decision

Retain the reviewed December 20 evidence rather than repeating old cases or pacing synthetic work. Its log documents **6 h 0.304 s elapsed**, 15 jobs and 85 periodic artifact audits; it is not six hours of continuous CPU processing. See [the run summary](runs/2026-12-20/run-review.json).

| Option | Availability and useful work |
|---|---|
| Continuous replay | 270 distinct RE2 recordings are readable but already evaluated. A controlled 12-recording sample finished in 2.107 s (1.941 s in jobs, no scheduled waiting). Linear sizing gives roughly 47 s for 270 on this machine, not an SLA or a new full-cohort run. No new authorized recordings were established. |
| Continuous monitoring | Could wait for **new** samples while checking availability, coverage and real trigger conditions. Requires a permitted service, read-only telemetry access, agreed sampling cadence, stable incident IDs, retention limits and an audited source. No such source or ingest loop has been verified here. |
| Engineering checks and Tirion | Useful when a new revision or verified issue arrives. Repeating an unchanged check adds no meaningful work. [PR #1](https://github.com/rishwanth9392-cmd/nightshift/pull/1) was remediated and merged. Its passing gate and the passing main gate are recorded in [submission readiness](SUBMISSION-READINESS.md). Neither pass demonstrates an automated proposal dispatch. |

Local readiness snapshot: 294 GiB available, AC attached at 80% battery; existing anonymous inputs occupy 227 MiB and the prior two-case demo tree about 276 KiB. Recheck `df -h .` and `pmset -g batt` at launch; artifact growth depends on input and receipt volume. Use Node, the existing Omega dependencies, private local storage and an authorized queue. Continuous mode processes a finite queue; it does not monitor. Do not start another unattended run for the submission. This document's preflight did not start one; use the original December 20 evidence.
