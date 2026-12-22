# Reviewing an incident queue

The December 21 benchmark used published revision 6589d4d for replay. The new tools are separate from the six-hour evidence. Tirion originally authored the two modules. Codex reconstructed them from the previous session, rewrote regression tests and evaluated the benchmark locally.

## Quality review

Use an independently verified full target commit SHA and a fresh GitHub snapshot captured outside Git. Set OWNER, REPO, SHA and SNAPSHOT accordingly. Store the snapshot in `runs/`, the configured `NIGHTSHIFT_OUTPUT_ROOT`, or a dedicated private directory whose absolute path you set in `NIGHTSHIFT_SNAPSHOT_ROOT`. Use a regular file, not a symlink, and keep the directory under operator control. The snapshot must fit in one page. Choose a fresh output directory inside runs.

```sh
(umask 077; set -C; gh api "repos/$OWNER/$REPO/commits/$SHA/check-runs?filter=all&per_page=100" > "$SNAPSHOT") &&
node quality.js --snapshot "$SNAPSHOT" --sha "$SHA" --out runs/quality-001
```

Only a successful exit with decision pass means a completed success was found. The expected check is SonarCloud Code Analysis from GitHub App 12526 (sonarqubecloud). Duplicates, incomplete results, truncated pages and mismatched commits block the decision. The Omega receipt verifies recomputation over the supplied snapshot. An offline snapshot may be stale or forged. Check the live gate and branch tip before release. A completed failure yields a fixed request for human review with Tirion. Nothing dispatches it, edits source or merges.

## Scoring a private queue

Use a private copy of completed progress and an independently prepared answer manifest. Keep both outside Git. Never pass labels to workers.

```sh
node evaluate.js "$PROGRESS" "$TRUTH"
```

Manifest fields are version (1), queueKey (the corresponding progress.key), cases (one object per case, with id such as case-1 and service such as cart). Confirm the queue order and input provenance before associating the key. The key alone cannot prove labels are correct. The scoring CLI strips one final _cpu from predictions. Coverage is alerts divided by all cases, alert precision is exact matches divided by alerts and all-case match rate includes abstentions and failures in the denominator. Undefined fractions are null.

## December 21 benchmark

Select all 270 simple_metrics.csv files in RCAEval RE2 OB, SS and TT. Order by relative path then shuffle with Python random.Random(2126). Keep time and *_cpu columns in anonymous numbered CSVs. Use the integer from inject_time.txt as split. Preserve the default minimum increase of 5. Run the dry-run queue mode for speed. Only after completion, compare each predicted service with its original service_fault directory prefix, removing the final underscore and fault suffix. This is a service agreement benchmark with known time boundaries. The CPU algorithm does not infer fault type.

| Group | Cases | Correct | Incorrect | Abstained |
|---|---:|---:|---:|---:|
| Online Boutique | 90 | 58 | 0 | 32 |
| Sock Shop | 90 | 60 | 0 | 30 |
| Train Ticket | 90 | 60 | 1 | 29 |
| All | 270 | 178 | 1 | 91 |

The unconditional largest median increase matched 197/270. The largest post-window median matched 142/270. Both baselines ranked the same eligible services without a threshold. All 45 delay cases led to abstentions. The sole loss alert was wrong. No healthy controls or external validation. Source: [RCAEval](https://zenodo.org/records/14590730).
