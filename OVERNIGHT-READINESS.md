# Overnight readiness: conditional, not authorized to launch

1. Check the intended local commit and clean tree. Run `npm test` and the separate recovery drill in DEMO-GUIDE.md. Use only private local storage with adequate disk, power, and no system sleep.
2. Review the entire queue for redistribution rights, sanitized CPU inputs, real work, known split times, no labels, and no overlapping or cloned incidents. The preflight checks distinct input bytes, not semantic independence or total wall time. Time a representative separate batch; do not pad a short queue or relabel waiting as investigation.
3. Set `NIGHTSHIFT_QUEUE_MANIFEST` to the exact absolute authorized manifest, `NIGHTSHIFT_OUTPUT_ROOT` to an existing private parent, and `RUN` to a fresh child. Check the actual queue **without starting it**:

```sh
node overnight.js --preflight --queue "$NIGHTSHIFT_QUEUE_MANIFEST"
```

4. Only after explicit launch approval, on macOS:

```sh
caffeinate -i node overnight.js --continuous --queue "$NIGHTSHIFT_QUEUE_MANIFEST" --out "$RUN"
```

This mode starts the next job immediately, never sleeps to reach a target duration, and stops at queue exhaustion. One attempt per job per invocation; failures do not spin. It audits between jobs once five minutes have elapsed and at the end; a long single job may extend that interval. `processingSeconds` measures time spent in jobs, `waitingSeconds` explicit schedule sleeps (zero in continuous mode), and `elapsedSeconds` includes auditing and overhead for this invocation. They are not cumulative over restarts. Queue preflight time precedes the session clock. The compatibility `--six-hours` schedule spaces work intentionally; do not use it as evidence of six processing hours.

5. On interruption, restart the identical command and inspect the distinct session ID, saved checkpoints and exact receipt reuse. Do not add separate sessions to claim an uninterrupted run. Inspect audit gaps, failures, artifact digests, actual start/end and duration before calling a session qualifying. Generate HTML privately as in DEMO-GUIDE.md. Never publish the entire output directory.

The historical RE2 manifest preflight counted 270 distinct readable inputs. It is already evaluated, not a new held-out cohort. Its readiness check did not establish six hours of substantive new work. No qualifying run was started by this change.
