# December 22 live verification

These are from a Tirion development session on the isolated follow-up worktree. The runs below were made with the integration changes present, before commit, on base `7fc0e715c1db35515e5f23aeba6494e79f2c6a91`. They are not the December 20 unattended run and do not certify a different revision’s quality gate. Private command output and Omega journals are retained locally, not included in Git.

## Real model handoff on synthetic input

Ollama `0.40.25` served `qwen3:4b` (model ID prefix `359d7dd4bcda`), which reported tool support. After downloading, the model server was restarted with cloud features disabled and without external network access. The initial attempt with no server produced no report; the unchanged protocol also failed once with the model available and then passed all four turns on a diagnostic repeat. The follow-up uses low-variance sampling, removes tool access on final-output turns, and reports a fixed failure phase without emitting raw model responses. Response and reference checks remain exact.

| Run (UTC) | Evidence-backed decision | Omega workflow | Investigator / independent verifier receipts |
|---|---|---|---|
| 2026-12-22 13:43:18–13:45:35, threshold 5 | Alert: `checkoutservice_cpu` +7.125; next-largest eligible shift +2 | `workflow_run_bc9c83dd-720e-4c07-b3ca-47664a0574a3` | `gtr_e05c0b6b-0900-4534-ae30-0eb637863a3e` / `gtr_cfabb2bd-4bfa-45e3-b35a-270a21813770` |
| 2026-12-22 13:45:36–13:48:00, threshold 8 | Abstain: largest eligible shift +7.125, below 8 | `workflow_run_3792b847-9349-41a0-9898-90423ed6e9b0` | `gtr_33038ccb-5386-474f-9873-3511294c5075` / `gtr_755a8d27-b6bb-4986-8e96-4f12a92f0376` |

The printed receipts were cross-checked against `completed` events and `result.json` for each run. The workflow IDs identify the live Omega teams; the receipt IDs identify deterministic numerical steps, not the model turns. The model requested the scoped replay, handed off its checked output, and used the returned job and receipts in the reviewer tool. It did not compute medians, diagnose a fault, generate code or dispatch a Tirion proposal. The regular test suite uses a scripted provider to exercise negative cases without inference.

## Separate pull-the-plug drill

`npm run dry-recovery -- runs/readiness-pull-the-plug` killed its own worker midway through case 2, skipped case 1 on restart, and reused the exact case-2 investigator receipt `gtr_642881fe-f91b-4d56-96e0-27268d916f4a`. Both outcomes were verified (alert, abstain). The generated dashboard showed both explanations, one interrupted restart and one completed-job skip. Follow [the demo instructions](DEMO-GUIDE.md) to record another short drill, never to reconstruct the historical run.

## Scope of security evidence

Tirion read the SonarQube gate directly and confirmed the historical release check on GitHub. The project has a working GitHub-to-Omega quality read; Vortex and a live proposal dispatch are not demonstrated. A redacted Gitleaks history scan reported a generic-key match on `benchmark-historical.json` at `f063bd2`. Review confirmed the matched field was the benchmark cohort SHA-256 identifier produced by `compare.js`, not a credential; no rule or finding was suppressed.
