# Night Shift

Night Shift gives an on-call developer a morning report about overnight CPU changes in one local incident replay. It names the strongest observed service symptom, shows the competing evidence, and abstains when a single symptom is not supported. It does not infer the fault type or propose a code patch.

## Six-hour Omega session · 20 December 2026

[Execution log](runs/2026-12-20/NightShift-queue-events.jsonl) · [HTML report](runs/2026-12-20/NightShift-six-hours.html) · [Verification summary](runs/2026-12-20/run-review.json) · [Review notes](runs/README.md)

This historical deterministic Omega session lasted 6 h 0.304 s elapsed and completed 15 jobs with 9 alerts, 6 abstentions, zero failures and 85 artifact audits. It included scheduled waits; it was neither six hours of active computation nor a live model run. Download the original HTML and open it locally. See [submission readiness](SUBMISSION-READINESS.md) for the release and the [demo runbook](FINAL-DEMO.md) for fresh, separate evidence.

## Run the synthetic replay

From this Git checkout with Node >=22.18 and npm:

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run replay -- --input fixtures/synthetic.csv --split 120 --out runs/synthetic-v2
cat runs/synthetic-v2/report.md
cat runs/synthetic-v2/result.json
```

Only installation needs the package registry. The synthetic replay needs no environment variables, credentials, hosted model, or paid API. For a separate RCAEval replay, download an RE2 archive from the [original Zenodo release](https://zenodo.org/records/14590730) ([RCAEval project](https://github.com/phamquiluan/RCAEval)), verify its checksum against the release, and extract it outside the repository. Then select **only** a sanitized `simple_metrics.csv` outside Git and replace `120` with the split in Unix seconds. Set `NIGHTSHIFT_INPUT_ROOT` to the absolute path of the private directory holding only reviewed, sanitized CSVs; the bundled `fixtures/` are allowed without configuration. Replay, triage and overnight accept regular CSVs in those roots, not symbolic links to files or directories below a root. Keep labels, injection metadata, original datasets and evaluation answers outside the project. Never point the workers at a dataset directory. Use a dedicated private output directory and one writer at a time.

## What runs under Omega

Tirion was used for documented development and workflow corrections; ChatGPT Codex assisted with repository setup, rules review, evidence verification and release publication. See the [Tirion evidence index](docs/TIRION-EVIDENCE.md) for the specific changes and attribution limits. `replay.js` starts a local Future AGI Omega 1.4.0 harness. It launches two deterministic governed Node commands with absolute paths and stops the harness in `finally` on normal or exceptional return. Receipt status, not stdout, determines worker success.

1. **Investigator** (`investigate.js`) reads the selected telemetry file, not sibling files. It writes `handoff.json` with both medians, counts, delta, eligible rank and decision. `telemetry.js` supplies the shared numeric CSV parser.
2. **Verifier/report worker** (`report.js`) re-reads telemetry. `verify.js` independently computes per-side statistics, rank and decision without calling the investigator. A mismatch fails the command; only checked evidence becomes `report.md`. The Markdown renderer is not a scoring interface. External scorers can read the atomic `result.json`: schema version 1, `alert` or `abstain`, full service column and unrounded shift (both null on abstention), reason and both receipt IDs. A failed check is not an abstention: the job fails without publishing a new result.

Replay is deterministic governed command execution, not LLM reasoning. The separate `triage` command adds two Omega agents without changing replay or its result contract.

### Opt-in local triage

With an already-installed, tool-capable **local** Ollama model and an offline-only Ollama server on `127.0.0.1:11434`, substitute its model name here:

```sh
npm run triage -- --local-model <installed-model> --input fixtures/synthetic.csv --split 120 --out runs/triage-v2
```

No model is selected implicitly. Without `--local-model` the command fails before replay; it never falls back to the scripted test provider. Use `ollama list` and `ollama show MODEL` to check the model is local and lists `tools`. Load the model before going offline, then bind the server to loopback with `OLLAMA_HOST=127.0.0.1:11434 OLLAMA_NO_CLOUD=1 ollama serve`. The adapter uses only the local chat endpoint, sends no API key and refuses redirects. The client cannot attest how a different server implements inference. See [live verification](LIVE-VERIFICATION.md) for the actual `qwen3:4b` runs and the separate recovery drill.

`triage.js` registers an investigator and reviewer with Omega Core 1.4.0 `defineTeam` (`previous` handoff). The investigator has one no-argument tool for the preselected replay. Only an exact copy of its verified finding can cross to the reviewer. The reviewer calls a reference-check tool with the job and both receipt IDs, then returns the checked finding and a bounded human follow-up. The CLI renders that result as a short morning report. Neither agent receives the CLI input path, environment, raw measurements or labels. Unexpected claims, references, tools or prose fail closed. An unsuccessful review does not invalidate a successful numerical replay or produce an agent report. Retry the command: the conversation starts over, but intact replay checkpoints and receipts are reused. No conversation history is required for recovery.

## Reading a finding

The parser expects plain unquoted numeric CSV, `time` and one or more `*_cpu` columns. It ignores other columns. Invalid times are counted across the file; duplicate valid timestamps are refused, not averaged. Missing or nonfinite CPU cells are counted within the windows and excluded per service. Unsorted rows are supported. The replay loads the file into memory.

Compare `[split−120, split)` with `[split, split+120)`. A service needs at least 60 finite measurements on **each** side. Rank signed after-minus-before median increases in input units, not percentages or absolute magnitudes of decreases. A unique winner must have a positive increase at least as large as `--min-delta` (provisional RCAEval default: **5**). An exact top tie, inadequate counts or no qualifying increase yields abstention. Comparisons precede display; no rounding determines the winner. The report distinguishes inadequate sampling, a nonpositive best shift, a positive shift below threshold, and a qualifying tie. For an alert it gives the winning shift and compares the next eligible shift when one exists. CPU shifts also occur in non-CPU incidents. The threshold is not calibrated for other sources. Correlate traffic, latency and deployment evidence before attributing cause.

## Restart and evidence

Start with a **fresh path** for this version. Older unmarked output trees (including the first milestone’s `runs/synthetic`) are never adopted: leave them intact and change `--out`. A fresh directory may contain the selected CSV, but not reserved output names. `.nightshift-owner` identifies the output format. On a local filesystem, an exclusive SQLite transaction serializes writers and releases its lock if the process dies. Top-level report/result files are hard-linked to private, content-checked publications. A foreign file, symlink or edited publication is not overwritten. Do not modify the reserved state or use a shared/network filesystem.

`current.json` is the atomic attempt marker. Treat only `completed` as current success; `running` can also mean interrupted. For a consistent concurrent read, read the completed marker, then `jobs/<job>/result.json` and report, and recheck the attempt ID/status. Retrying clears the owned top-level publication before validating the new attempt. Failure marks that attempt `failed`; the prior job’s files remain available by ID. If a command cannot identify an output directory or cannot acquire ownership/the lock, it cannot record an attempt there. Use a private local disk with space for retained artifacts; no automatic retention policy is applied.

Rerun the same command with the same output directory. Under `jobs/<job-id>/`, the key binds telemetry SHA-256, split, analysis version, threshold, time/sample policy, repository HEAD and a fingerprint of the working analysis/coordinator sources and lockfile. An uncommitted change to those bytes invalidates reuse even at the same HEAD. Keep the input unchanged during execution. Atomic renames publish artifacts and then the checksummed checkpoint. A step can be reused only with its recorded receipt ID and matching output hash. Rebuilding the investigator invalidates verification. These hashes detect accidental corruption, not malicious rewrites. A stop before checkpoint publication can repeat uncheckpointed work.

`events.jsonl` records timestamps, job IDs, starts, completions, failures and reuse without raw samples or personal paths. Inspect it alongside the handoff and receipts to distinguish a new check from a cache hit. Omega's own `.omega/` state is private and may contain local paths. Do not publish the output tree, raw metrics or private logs. See [the evidence checklist](AGENTS.md) before sharing any reviewed log.

## Authorizing private CLI paths

CLI output must be a descendant of this checkout’s `runs/` directory by default. For external evidence, set `NIGHTSHIFT_OUTPUT_ROOT` to an existing absolute private parent directory owned by the operator, not the filesystem root or a shared temp directory. Pass a fresh child of that parent to `--out` (or to `dry-recovery`). Use the same root and destination on resume. Keep the parent private and do not let other processes modify its contents. The CLI resolves existing ancestors before checking containment, including for a new directory.

The overnight CLI accepts `fixtures/queue.json`, `state/authorized-queue.json`, or the exact absolute regular file selected by the operator in `NIGHTSHIFT_QUEUE_MANIFEST`. Set that variable for an external manifest and pass the same path to `--queue`. These roots and manifest settings are operator policy. Keep them private, do not allow concurrent untrusted writes to them, and do not give an agent permission to set them. Replay uses the system Git at `/usr/bin/git` for repository identity.

## Overnight queue and morning report

Each manifest is an explicit authorization list, not a directory scan. Copy the **format** of `fixtures/queue.json` into the ignored `state/authorized-queue.json` and select only sanitized local CSVs you have permission to analyze. `split` is an integer Unix timestamp; `minDelta` is optional. Input paths resolve relative to the manifest (absolute local paths also work) and must be inside `fixtures/` or the operator's `NIGHTSHIFT_INPUT_ROOT`. Never publish the private manifest. The checked-in fixture exercises one alert and one abstention on synthetic data; it is not a real-incident benchmark.

For a short offline run or a reproducible interrupted-run drill, use separate fresh directories:

```sh
npm run overnight -- --dry-run --queue fixtures/queue.json --out runs/queue-short
npm run dry-recovery -- runs/queue-recovery-new
```

**Six-hour command — only after separate go-ahead**, with the private authorized queue prepared, at least two entries, and a fresh local output directory. On macOS, `caffeinate -i` prevents idle system sleep while the foreground command runs:

```sh
caffeinate -i npm run overnight -- --six-hours --queue state/authorized-queue.json --out runs/overnight-six-hours
```

This uses deterministic Omega replay; it does not require or simulate a model. To run agent review for each job instead, use a separate output directory and explicitly add `--local-model <installed-tool-capable-model>` after verifying an offline-only local server. There is no scripted model fallback in the runner.

The first pending job starts immediately on a fresh multi-job run, and the last is scheduled no earlier than six elapsed hours after launch. Between slots, a persistent Omega harness runs a read-only evidence check at most five minutes apart while waiting, and once before finishing. Receipts and actual timestamps distinguish audits from new investigations. Keep the machine awake and allow time for the final job. No run is certified solely by the flag: review start/end, elapsed time, failures, interruptions and audit gaps; do not add time from separate sessions together.

The runner saves `progress.json` and refreshes `morning.md` after each job. The report separates findings, abstentions, failures and unfinished work, with relative evidence links. `queue-events.jsonl` contains session IDs, UTC times, ordinal case IDs, opaque job IDs, outcomes and audit receipts, not input paths or exception text. The underlying Omega state is private: do not publish the whole tree. Use a trusted local filesystem and do not edit state while running.

To recover, rerun the **same command and output directory**. The writer lock releases on process death. The runner checks replay identity and artifact hashes before skipping a completed job; an unfinished or failed job calls replay again, reusing verified steps. A failed job does not stop later jobs; a finished queue with failures exits nonzero. A changed manifest or execution mode requires a new output directory. A restart has its own session ID and schedule; if everything is already complete it checks and exits rather than pretending to run overnight again. For a new uninterrupted evidence run, use a fresh directory.

## Historical milestone checks (December 17–21)

On Node 26.10.0, `npm test` passed all 22 tests, including queue timing, failure isolation, private-path redaction, evidence invalidation, writer exclusion and forced-stop recovery. After the suite, `npm run dry-recovery -- runs/overnight-dry-recovery` killed a real process mid-job: `case-1` was skipped after restart, and `case-2` reused its first investigator receipt and abstained. At that early milestone the local Ollama installation was unavailable, so no live handoff occurred then. December 22 live local inference is documented separately in [live verification](LIVE-VERIFICATION.md). Before the coordinator change, the six initial output-safety regressions all failed on the first milestone. The final suite covers foreign files and dangling symlinks, writer contention, failed attempts after success, source fingerprints and archival. Three offline agent tests exercise the real Omega team runtime with a scripted test fixture, including altered claims, wrong receipts, abstention and recovery. They are **not** live model runs. The recovery test kills a separate replay process after the investigator saves its receipt, starts a new harness, checks the reused ID, and confirms only one investigator completion. Tests also exercise malformed input, window boundaries, sample counts, ties, subthreshold changes, independent rejection of a wrong median, changed inputs and thresholds, bad checkpoints and artifacts, and the published JSON contract.

The synthetic CLI run at split 120 reported `checkoutservice_cpu`: median 10 → 17.125 (**+7.125**), ahead of `frontend_cpu` (+2), with 60 measurements per service per side. This was a short local replay, not a six-hour unattended run or a live evaluation on RCAEval.

**Release checks:** PR #2 was merged on December 22. Its [merge-commit SonarQube check](https://github.com/rishwanth9392-cmd/nightshift/runs/157713678728) passed on `a7c44ce0f7c26adcff22db35396b66d4fc71f387`. The current submission must use the [latest main branch](https://github.com/rishwanth9392-cmd/nightshift/commits/main/) and its [SonarQube dashboard](https://sonarcloud.io/dashboard?id=rishwanth9392-cmd_nightshift&branch=main). A historical pass is not proof of a later commit's gate. See [live verification](LIVE-VERIFICATION.md) for the later local model runs and [submission readiness](SUBMISSION-READINESS.md) for outstanding owner actions. Vortex activation has not been demonstrated.

## License

[MIT](LICENSE)

## Engineering review, optional comparison and operator dashboard

[Demo commands](DEMO-GUIDE.md) · [Three-minute recording](FINAL-DEMO.md) · [Overnight preflight](OVERNIGHT-READINESS.md) · [Submission status](SUBMISSION-READINESS.md) · [Verification and limits](IMPLEMENTATION-STATUS.md)

`engineering.js --review` coordinates receipt-backed replay and quality verification, independently of the CPU finding. It journals each decision under an attempt ID. A live check uses an operator-provided `GH_TOKEN` for a read-only GitHub API request to this repository, checks the exact SHA, app and result, and rejects completed checks older than 24 hours. This is the SonarQube publisher’s GitHub **check**, not an independent fetch of Sonar issue details or a main-branch release gate. Use `--public-read` for a credential-free lookup in this public repository; it cannot dispatch or validate a proposal. With `--quality-revision FULL_SHA` it may read a published ancestor, which is reported separately from the local replay revision and never certifies the latter. A live pass records `NO_ACTION`, not a pending task. Offline snapshots cannot authorize a dispatch or release. Unavailable evidence blocks progress. No environment file is loaded: `GH_TOKEN` is optional for authenticated review only, and should come from the operator's credential store, not source control.

Only a verified failed live check produces the fixed documentation-review task. The optional operator launcher rechecks that failure, requires a separate clean `review/` worktree at the base revision and a terminal confirmation, and requests one tool-free, time-limited draft. It never applies changes. The human can edit and commit **only DEMO-GUIDE.md** in that worktree, then pass its full SHA via `--proposal` from the unchanged base. The coordinator checks parentage, scope, diff and tests, and requires a fresh check on the proposed revision. Nothing pushes, publishes or merges. A private unpublished commit normally has no such result.

`compare.js predict` evaluates four versioned policies on an explicitly selected, label-free manifest. The optional adaptive policy retains verified baseline abstentions and also abstains when the winning shift is ≤ twice its own pre-window median absolute deviation, or its separation from the runner-up is ≤ max(MAD, threshold/5). These are provisional engineering rules, not probabilities. `compare.js score` joins separately supplied labels after prediction. Set `partition` to `development`, `historical` or `held-out`; optionally supply `application` and `fault` on each truth row. The operator must validate the input digests/order and independence of splits; declaring a partition does not establish it. Comparison keys bind numbered cases, input hashes, splits and thresholds; they are not old overnight queue keys.

Default Omega replay remains unchanged. Tirion implemented these local milestones with Node’s built-in test runner, Git, the existing Omega libraries and a read-only SonarQube MCP lookup. No new model or package is required. The historical 270-case comparison is in [implementation status](IMPLEMENTATION-STATUS.md).

## Additional evaluation

[Offline quality checks and 270-case benchmark](REVIEW.md)
