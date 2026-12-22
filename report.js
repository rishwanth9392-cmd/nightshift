import {readFileSync,writeFileSync} from 'node:fs';
import {check} from './verify.js';
import {explainDecision} from './explain.js';
const [input,source,config,output] = process.argv.slice(2);
const e = JSON.parse(readFileSync(source));
const {split,threshold,commit,fingerprint,inputHash,policy} = JSON.parse(config);
check(readFileSync(input,'utf8'),split,threshold,e);
const lines = ['# Morning CPU report','',`**${e.status}** — ${e.reason}. ${e.service ?? 'No unique qualifying symptom'}.`,
  `Why this decision: ${explainDecision(e,threshold)}`,
  `Independent numerical check: passed. Commit: ${commit}. Analysis fingerprint: ${fingerprint}. Input SHA-256: ${inputHash}.`,
  `Windows: [${split-policy.seconds}, ${split}) and [${split}, ${split+policy.seconds}); minimum ${policy.minimum} finite samples on each side; minimum increase ${threshold} input CPU units.`,
  `Dropped ${e.invalidTimes} invalid timestamps (whole file); ${e.invalidValues} invalid CPU cells (windows).`,
  `Leader / runner-up among sample-qualified services: ${e.ranked[0] ?? 'none'} / ${e.ranked[1] ?? 'none'}.`,'',
  '| Service | Before n | Before median | After n | After median | Shift |','|---|---:|---:|---:|---:|---:|',
  ...e.stats.map(x=>`| ${x.service} | ${x.nBefore} | ${x.before ?? '—'} | ${x.nAfter} | ${x.after ?? '—'} | ${x.delta ?? '—'} |`),'',
  `Reproduce: npm run replay -- --input <same-sanitized-csv> --split ${split} --min-delta ${threshold} --out <directory>`,
  'Human follow-up: compare traffic, deployments and latency across these windows. CPU rank is a symptom, not a fault type or proof of causation.'];
writeFileSync(output,lines.join('\n')+'\n');
