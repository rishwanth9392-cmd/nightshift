# Night Shift

Night Shift gives an on-call developer a morning report about overnight CPU changes in one local incident replay. It names the strongest observed service symptom, shows the competing evidence, and abstains when a single symptom is not supported. It does not infer the fault type or propose a code patch.

## Run the synthetic replay

From this Git checkout with Node >=22.18 and npm:

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run replay -- --input fixtures/synthetic.csv --split 120 --out runs/synthetic
cat runs/synthetic/report.md
cat runs/synthetic/result.json
```

Only installation needs the package registry. No environment variables, credentials, hosted model, or paid API are needed. For RCAEval, select **only** a sanitized `simple_metrics.csv` outside Git and replace `120` with the split in Unix seconds. Keep labels, injection metadata, original datasets and evaluation answers outside the project. Never point the workers at a dataset directory. Use a dedicated private output directory and one writer at a time.

## What runs under Omega

Tirion is the primary implementation tool; ChatGPT Codex assisted with initial repository setup and rules review. `replay.js` starts a local Future AGI Omega 1.4.0 harness. It launches two deterministic governed Node commands with absolute paths and stops the harness in `finally` on normal or exceptional return. Receipt status, not stdout, determines worker success.

1. **Investigator** (`investigate.js`) reads the selected telemetry file, not sibling files. It writes `handoff.json` with both medians, counts, delta, eligible rank and decision. `telemetry.js` supplies the shared numeric CSV parser.
2. **Verifier/report worker** (`report.js`) re-reads telemetry. `verify.js` independently computes per-side statistics, rank and decision without calling the investigator. A mismatch fails the command; only checked evidence becomes `report.md`. The Markdown renderer is not a scoring interface. External scorers can read the atomic `result.json`: schema version 1, `alert` or `abstain`, full service column and unrounded shift (both null on abstention), reason and both receipt IDs. A failed check is not an abstention: the job fails without publishing a new result.

This is governed command execution, not LLM reasoning or a hosted agent deployment. A later Omega agent layer can consume the same handoff and call the same verifier without changing the external result contract.

## Reading a finding

The parser expects plain unquoted numeric CSV, `time` and one or more `*_cpu` columns. It ignores other columns. Invalid times are counted across the file; duplicate valid timestamps are refused, not averaged. Missing or nonfinite CPU cells are counted within the windows and excluded per service. Unsorted rows are supported. The replay loads the file into memory.

Compare `[split−120, split)` with `[split, split+120)`. A service needs at least 60 finite measurements on **each** side. Rank signed after-minus-before median increases in input units, not percentages or absolute magnitudes of decreases. A unique winner must have a positive increase at least as large as `--min-delta` (provisional RCAEval default: **5**). An exact top tie, inadequate counts or no qualifying increase yields abstention. Comparisons precede display; no rounding determines the winner. CPU shifts also occur in non-CPU incidents. The threshold is not calibrated for other sources. Correlate traffic, latency and deployment evidence before attributing cause.

## Restart and evidence

Rerun the same command with the same output directory. Under `jobs/<job-id>/`, the key binds telemetry SHA-256, split, analysis version, threshold, time/sample policy and current repository HEAD. HEAD identifies the attached checkout, not uncommitted changes; bump the analysis version when changing semantics. Keep the input unchanged during execution. Atomic renames publish artifacts and then the checksummed checkpoint. A step can be reused only with its recorded receipt ID and matching output hash. Rebuilding the investigator invalidates verification. These hashes detect accidental corruption, not malicious rewrites. A stop before checkpoint publication can repeat uncheckpointed work.

`events.jsonl` records timestamps, job IDs, starts, completions, failures and reuse without raw samples or personal paths. Inspect it alongside the handoff and receipts to distinguish a new check from a cache hit. Omega's own `.omega/` state is private and may contain local paths. Do not publish the output tree, raw metrics or private logs. See [the evidence checklist](AGENTS.md) before sharing any reviewed log.

## Checks actually run

On Node 26.10.0, `npm test` passed all seven tests. The recovery test kills a separate replay process after the investigator saves its receipt, starts a new harness, checks the reused ID, and confirms only one investigator completion. Tests also exercise malformed input, window boundaries, sample counts, ties, subthreshold changes, independent rejection of a wrong median, changed inputs and thresholds, bad checkpoints and artifacts, and the published JSON contract.

The synthetic CLI run at split 120 reported `checkoutservice_cpu`: median 10 → 17.125 (**+7.125**), ahead of `frontend_cpu` (+2), with 60 measurements per service per side. This was a short local replay, not a six-hour unattended run or a live evaluation on RCAEval.

**Separate quality check, planned:** after an authorized publication, run independent SonarQube Cloud analysis on the intended revision, verify the existing event gate on main and record its link and commit. No SonarQube result is claimed here. Vortex setup is deferred by the owner. The [project instructions and submission checklist](AGENTS.md) remain in place.

## License

[MIT](LICENSE)
