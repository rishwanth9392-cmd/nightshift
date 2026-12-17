# Night Shift 2026 project instructions

Read this before planning, building, running or submitting. This is the WeMakeDevs Night Shift entry in the aws workspace. Keep the hackathon project separate from earlier research. The owner confirmed Tirion as the intended coding tool.

## Registration and timing

- Register on the event page as an individual or a team of up to four. Each person may enter on one team. Follow the event code of conduct.
- All times are IST (UTC+05:30). The build window opens 17 December 2026 at 00:01 and closes 23 December 2026 at 23:59. Planning may precede it. Create the repository, implementation, agents and SonarQube project within that window.
- Work on personal time and equipment. Exclude employer code, data and credentials. Build a fresh entry. Recycled projects, invented logs and staged demonstrations disqualify the entry.

## How to build

1. Use **Tirion** as the primary coding tool from the first implementation step. Keep a record of its work and list supporting tools in the README. Record a real check and fix for the demo.
2. Publish a public GitHub repository with an open-source license. Explain each agent's role, setup, execution, verification and recovery in the README. Use a real repository that the team has permission to work on. A sample app or permitted fork can serve as the target.
3. Import the public repository into **SonarQube Cloud** and connect Tirion via Vortex. Keep the event quality gate intact. Verify a passing result on main for the submitted commit. Keep secrets and private inputs out of Git history and public evidence.
4. Run the agents on **Future AGI Omega**. Save progress durably between steps. Give each job a stable identifier so a restart can skip completed work. For stronger integration, have Omega pass proposed code edits to Tirion and check the relevant SonarQube result before any merge.
5. Separate public test inputs from evaluation answers. Check redistribution rights before adding data. Keep the original datasets outside the repository.

## Evidence and submission checklist

Mark an item complete only after checking the evidence. Recheck official instructions at submission.

- [ ] Confirm registration and team membership.
- [ ] Verify the public GitHub link, license, README and runnable setup from a clean clone.
- [ ] Verify the SonarQube Cloud link and passing main branch gate on real code.
- [ ] Run Omega for at least six consecutive hours within the event without human input. Answering an agent interrupts the unattended period. Reserve time for a retry. Save genuine timestamped logs in runs/ with the start, end, job IDs, actions, outcomes and failures. Review for secrets before sharing.
- [ ] Separately stop the program mid-job, restart it and show the last saved step and completed job IDs. Confirm that completed work was skipped. Leave judges reproducible instructions.
- [ ] Record a video of at most three minutes showing Tirion building with SonarQube checks, the working Omega agents, and the stop-and-resume test.
- [ ] Complete the Tirion and Omega feedback form. Submit the public repo, SonarQube Cloud project, six-hour log, working demo link and feedback by 23 December 2026 at 23:59 IST. Check link access and submission confirmation.

## Judging and optional prizes

Sonar, Future AGI and WeMakeDevs announce winners in early January 2027. Awards cover the combined workflow and each tool individually. All prize entries must use both tools.

| Criterion | Points |
| --- | ---: |
| Tirion and SonarQube | 25 |
| Omega | 25 |
| How the tools work together (also the tie-breaker) | 20 |
| Practical value and trustworthiness | 20 |
| Demo | 10 |

- Morning report award — summarize completed work, failed attempts, checks, remaining risks and decisions for the human reviewer. Link evidence.
- Keyboard prize — before submissions close, share the project on both X and LinkedIn. Mention Night Shift and tag Sonar, Future AGI and WeMakeDevs on each platform. Include both post URLs in the submission.
- HomeView draw — registered participants can star the official Omega GitHub repository before the deadline.
- These are optional. The checklist does not authorize posting, starring or submitting on anyone's behalf.

## Official references

Reviewed 17 December 2026. Consult the live event pages for changes.

- [Rules](https://www.wemakedevs.org/hackathons/nightshift/rules)
- [Schedule](https://www.wemakedevs.org/hackathons/nightshift/schedule)
- [Registration, deliverables, scoring and FAQ](https://www.wemakedevs.org/hackathons/nightshift)
- [Tool setup and support](https://www.wemakedevs.org/hackathons/nightshift/resources)
