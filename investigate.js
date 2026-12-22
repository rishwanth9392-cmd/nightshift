import {readFileSync, writeFileSync} from 'node:fs';
import {parse, policy} from './telemetry.js';
function median(values) {
  if (!values.length) return null;
  values.sort((a,b) => a-b);
  const m = Math.floor(values.length / 2);
  return values.length % 2 ? values[m] : values[m-1]/2 + values[m]/2;
}
export function investigate(text, split, threshold) {
  const {rows, services, invalidTimes, invalidValues} = parse(text, split);
  const stats = services.map((service,i) => {
    const sides = [[], []];
    for (const {t,values} of rows) if (values[i] !== null) sides[Number(t >= split)].push(values[i]);
    const [before, after] = sides.map(median);
    const [nBefore,nAfter] = sides.map(s => s.length);
    return {service,nBefore,nAfter,before,after,delta: before === null || after === null ? null : after-before};
  });
  const ranked = stats.filter(x => Math.min(x.nBefore,x.nAfter) >= policy.minimum).sort((a,b) => b.delta-a.delta);
  const [top,second] = ranked;
  if (stats.some(x => x.delta !== null && !Number.isFinite(x.delta))) throw Error('unrepresentable shift');
  let reason = 'largest qualifying CPU increase';
  if (!top || top.delta <= 0 || top.delta < threshold) reason = 'insufficient evidence';
  else if (top.delta === second?.delta) reason = 'tied largest increase';
  const alert = reason === 'largest qualifying CPU increase';
  return {invalidTimes,invalidValues,stats,ranked:ranked.map(x=>x.service),status:alert?'alert':'abstain',service:alert?top.service:null,delta:alert?top.delta:null,reason};
}
if (import.meta.main) {
  const [input, split, threshold, output] = process.argv.slice(2);
  writeFileSync(output,JSON.stringify(investigate(readFileSync(input,'utf8'),Number(split),Number(threshold))));
}
