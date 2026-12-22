# Engineering verification · historical December 21 notes

The checkpoints below are not the current release state. [Submission readiness](SUBMISSION-READINESS.md) tracks the verified December 22 release, current execution evidence and remaining owner actions.

The clean `nightshift/dec21-rebuild` checkout at `abfd5ff8d89b6fd45a34794599b9b506c4587e3b` passed all 32 baseline tests with Node 26.10.0. The suite included real Omega command receipts and process interruption/restart. The baseline is retained locally at `checkpoint/dec21-abfd5ff`.

SonarQube Cloud listed only `main` (analysis dated December 17); there was no branch gate for this checkout. GitHub CLI authentication did not verify in this session. Neither historical checks nor offline fixture results certify this revision. Installed Tirion supports `--prompt`; no recursive headless session was launched.

## New offline comparison, historical cohort (not held out)

Predictions were generated without label access through the prediction interface. Afterward a separate scoring process verified every numbered case ID and input digest against the saved group metadata, reconstructed the batch key, checked the original truth rows, and joined the labels. No original dataset or answer file was copied into Git.

| Method | Cases | Alerts | Correct | Incorrect | Abstain | Failed | Coverage | Alert precision | Overall match |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Highest post median | 270 | 270 | 142 | 128 | 0 | 0 | 100% | 52.59% | 52.59% |
| Largest increase | 270 | 270 | 197 | 73 | 0 | 0 | 100% | 72.96% | 72.96% |
| Existing threshold | 270 | 179 | 178 | 1 | 91 | 0 | 66.30% | 99.44% | 65.93% |
| Optional adaptive MAD | 270 | 179 | 178 | 1 | 91 | 0 | 66.30% | 99.44% | 65.93% |

The adaptive method did not improve the aggregate result. Keep deterministic replay as default. The full aggregate counts and rates by application and fault are in `benchmark-historical.json`. The previous independent Python verification and original historical numbers remain attributable to the previous method only. No new independent adaptive verifier, healthy controls, or held-out study is claimed.

## Engineering evidence and limits

- Actual saved Omega quality recomputation: snapshot at published `6589d4d3cebe77e8b7c9f6f4425ebf614b749d77`, decision `pass`, receipt `gtr_3a0fa9a8-eaac-4684-bbdd-7ebdea804431`. This is not fresh live evidence for that SHA or a gate for any local milestone.
- Controlled recovery: skipped `case-1`, resumed `case-2`, reused `gtr_1ec3f0b9-9da2-4e2f-a682-8654e153fd69`, outcomes alert/abstain. Private demo report and journals under `runs/dec21-engineering-drill/`; no changes to historical evidence.
- The CLI and its tool denial/timeout flags were inspected; operator dispatch was **not** exercised with a model. Only a documentation proposal is supported. Tests and successful process exit do not prove a useful draft. No automatic release, issue-level diagnosis, Vortex run, or live proposed-revision gate.
- The complete suite progressed from 32 baseline tests to 34 after the coordinator. The first comparison run exposed duplicate incident material in the synthetic demonstration manifest; the duplicate rejection was retained and the regression now checks it explicitly. Subsequent phase suites passed (36, 37, 38). Final verification also covers the bounded task and annotation adapter; no mock is counted as a live integration.
- This December 21 engineering milestone did not start another unattended run. The separate December 20 run is preserved in [runs/](runs/README.md).

## December 21 release follow-up

Tirion implemented and tested the no-action path at `297c877`: a passing live check had previously ended in `AWAIT_REVIEW` despite there being no task. A real read at 13:48 UTC verified the exact published PR #1 SHA `6589d4d3cebe77e8b7c9f6f4425ebf614b749d77`, GitHub check run `156282028731`. Omega independently recomputed `pass` (receipt `gtr_4f4005bf-e824-4f09-aa19-edcbe94e8d75`), wrote `NO_ACTION`, and produced no handoff. SonarQube PR #1 reported `OK` and returned 18 closed issues, none open. This is live evidence about a **published older revision**, not a release-candidate gate. A separate synthetic drill skipped case 1 and reused case 2 investigator receipt `gtr_511281ff-0b87-425f-81c4-1891b38f6023`. The full suite passed 41/41. No fresh model-generated code change is claimed.
