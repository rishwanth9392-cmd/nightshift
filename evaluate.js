import {readFileSync} from 'node:fs';

function check(ok) {
  if (!ok) throw Error('Invalid evaluation input');
}
function index(rows) {
  check(Array.isArray(rows));
  const map = new Map();
  for (const row of rows) {
    const id = row?.id;
    check(typeof id === 'string' && /^case-[1-9][0-9]*$/.test(id) && !map.has(id));
    map.set(id,row);
  }
  return map;
}
const service = value => typeof value === 'string' && /^[A-Za-z0-9_.-]+$/.test(value);
const rate = (numerator,denominator) => ({numerator,denominator,value:denominator ? numerator/denominator : null});

export function evaluate(progress,truth) {
  check(truth?.version === 1 && typeof progress?.key === 'string' &&
    /^[a-f0-9]{64}$/.test(progress.key) && truth.queueKey === progress.key);
  const items = index(progress.items), cases = index(truth.cases);
  check(items.size === cases.size);
  let alerts=0,hits=0,abstentions=0,failures=0;
  for (const [id,answer] of cases) {
    const item = items.get(id);
    check(item && service(answer.service));
    if (item.status === 'failed') {
      check(item.decision == null && item.service == null);
      failures++;
      continue;
    }
    check(item.status === 'completed');
    if (item.decision === 'abstain') {
      check(item.service === null);
      abstentions++;
      continue;
    }
    check(item.decision === 'alert' && service(item.service) && item.service.endsWith('_cpu') && item.service.length>4);
    alerts++;
    if (item.service.slice(0,-4) === answer.service) hits++;
  }
  const total = cases.size;
  return {total,alerts,abstentions,failures,hits,coverage:rate(alerts,total),
    alertPrecision:rate(hits,alerts),top1HitRate:rate(hits,total)};
}

if (import.meta.main) {
  try {
    const files = process.argv.slice(2);
    check(files.length===2);
    console.log(JSON.stringify(evaluate(...files.map(f=>JSON.parse(readFileSync(f,'utf8'))))));
  } catch {
    console.error('Evaluation rejected.');
    process.exitCode=1;
  }
}
