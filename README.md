# Night Shift

An overnight investigation crew for developers. The goal is to turn failures in an authorized repository into a morning report that shows what happened, what the agents verified and what still needs a human decision.

**Status — project setup, 17 December 2026.** This first commit contains the event checklist and repository safeguards. There is no runnable agent or recorded run yet.

## Planned workflow

1. Collect evidence for a failed job and record its identity.
2. Investigate the failure and separate reproducible findings from open questions.
3. Use Tirion for proposed code changes. Check the results with tests and SonarQube Cloud.
4. Have Omega save progress at each handoff and resume interrupted work without repeating completed steps.
5. Link each finding in the morning report to its evidence, including failures.

## Development and verification

[Project instructions and submission checklist](AGENTS.md) track the event requirements. Tirion is the primary coding tool. Omega will run the agents. ChatGPT Codex assisted with the initial repository setup and rules review.

Before submission, document the tested install and run commands, environment variable names, example target, restart procedure and results. Link the passing SonarQube Cloud analysis, timestamped unattended run log and demo here. Keep credentials, local state and raw datasets outside version control.

## License

[MIT](LICENSE)
