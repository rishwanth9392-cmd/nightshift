import assert from 'node:assert/strict';
import {parse, policy} from './telemetry.js';
// Same CSV contract, independent aggregation, ranking and decision check.
export function check(text, split, threshold, evidence) {
  const data = parse(text,split);
  assert.equal(evidence.invalidTimes,data.invalidTimes);
  assert.equal(evidence.invalidValues,data.invalidValues);
  assert.equal(evidence.stats.length,data.services.length);
  const eligible = [];
  for (const [i,service] of data.services.entries()) {
    const summarize = rows => {
      const a = rows.map(r=>r.values[i]).filter(Number.isFinite).sort((x,y)=>x-y);
      const n = a.length;
      return [n,n === 0 ? null : n % 2 ? a[(n-1)/2] : a[n/2-1]/2+a[n/2]/2];
    };
    const [nBefore,before] = summarize(data.rows.filter(r=>r.t<split));
    const [nAfter,after] = summarize(data.rows.filter(r=>r.t>=split));
    const delta = before === null || after === null ? null : after-before;
    assert.deepEqual(evidence.stats[i],{service,nBefore,before,nAfter,after,delta});
    if (nBefore >= policy.minimum && nAfter >= policy.minimum) eligible.push({service,delta});
  }
  eligible.sort((x,y)=>y.delta-x.delta);
  assert.deepEqual(evidence.ranked,eligible.map(x=>x.service));
  const winners = eligible.filter(x=>x.delta > 0 && x.delta >= threshold && x.delta === eligible[0].delta);
  const winner = winners.length === 1 ? winners[0] : null;
  assert.equal(evidence.status,winner?'alert':'abstain');
  assert.equal(evidence.service,winner?.service ?? null);
  assert.equal(evidence.delta,winner?.delta ?? null);
  assert.equal(evidence.reason,winner?'largest qualifying CPU increase':winners.length?'tied largest increase':'insufficient evidence');
}
