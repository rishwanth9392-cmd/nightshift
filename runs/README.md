# Run evidence

The [20 December 2026 session](2026-12-20/) used [revision f5ca291](https://github.com/rishwanth9392-cmd/nightshift/commit/f5ca291973d9dfe53fb99ff0b47b6203c52667c1). The log records one start at 08:35:46.229 UTC and one finish at 14:35:46.533 UTC. The elapsed wall time was 21,600.304 seconds. No restart appears in the 117 events.

All 85 audits passed. The longest interval between events was 300.143 seconds. The largest gap between consecutive audits was 300.318 seconds. The first audit occurred 300.447 seconds after launch. The five-minute cadence is a scheduling target.

The local review checked four SHA-256 artifact hashes per job and matched 15 investigator/verifier receipt pairs to the checkpoints. The HTML report includes receipt IDs. The public files omit private inputs, local paths and internal Omega state. The queue log is byte-for-byte unchanged. The exports do not establish which dataset archives supplied the inputs.

To check the downloaded files from the repository root, run the following command and compare the output with the hashes below.

```sh
shasum -a 256 runs/2026-12-20/*
```

~~~
8131ed00f6936901f4bd8441d3f63e397ab99c9dbb4d001b25e49f65a54bc96c  runs/2026-12-20/NightShift-queue-events.jsonl
faef64209991bcb871b130cc272d8faa29e93ceb7732c09a014bbd7b4ac2437e  runs/2026-12-20/NightShift-six-hours.html
0c9e87f11368e43a3d68b87fc37745c94ad6a5bf779717c9019d5060c25276e4  runs/2026-12-20/run-review.json
~~~
