// Predict first from sanitized inputs only. Score in a separate process with labels.
import {readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {authorizedManifest} from './cli-paths.js';
import {investigate} from './investigate.js';
import {check} from './verify.js';
import {parse} from './telemetry.js';
import {evaluate} from './evaluate.js';
import {hash,json} from './queue-evidence.js';
const ids=['post-median/v1','delta/v1','rcaeval-cpu/1','adaptive-mad/v1'];
const valid=x=>{if(!x)throw Error('Invalid comparison input');};
function winner(rows,field){const ordered=[...rows].sort((a,b)=>b[field]-a[field]);return ordered[0] && ordered[0][field]!==ordered[1]?.[field]?ordered[0].service:null;}
export function decisions(text,split,threshold=5){
  valid(Number.isSafeInteger(split)&&Number.isFinite(threshold)&&threshold>=0);
  const e=investigate(text,split,threshold);check(text,split,threshold,e);
  const ranked=e.ranked.map(name=>e.stats.find(s=>s.service===name));
  let adaptive=e.service,reason=e.reason,mad=null,gap=null;
  if(!ranked.length)reason='Insufficient samples on one or both sides';
  else if(!adaptive)reason='No unique qualifying shift; inspect approved latency and network counters';
  else{
    const {rows,services}=parse(text,split),index=services.indexOf(adaptive),top=ranked[0];
    const deviations=rows.filter(x=>x.t<split && x.values[index]!==null).map(x=>Math.abs(x.values[index]-top.before)).sort((a,b)=>a-b);
    const mid=deviations.length>>1;mad=deviations.length%2?deviations[mid]:deviations[mid-1]/2+deviations[mid]/2;
    gap=ranked[1]?top.delta-ranked[1].delta:null;
    if(top.delta<=2*mad){adaptive=null;reason='High baseline variability; inspect a longer approved baseline';}
    else if(gap!==null && gap<=Math.max(mad,threshold/5)){adaptive=null;reason='Close candidates; request approved service latency evidence';}
  }
  return {services:[winner(ranked,'after'),winner(ranked,'delta'),e.service,adaptive],reason,mad,gap};
}
export function predict(path){
  const manifest=json(path);valid(manifest.version===1 && Array.isArray(manifest.jobs)&&manifest.jobs.length);
  const methods=Object.fromEntries(ids.map(id=>[id,[]])),identities=[],seen=new Set();
  for(const [i,j] of manifest.jobs.entries()){
    valid(j&&Object.keys(j).every(k=>['input','split','minDelta'].includes(k)) && typeof j.input==='string' && j.input.endsWith('.csv') && Number.isSafeInteger(j.split));
    const id=`case-${i+1}`,threshold=j.minDelta??5;valid(Number.isFinite(threshold)&&threshold>=0);
    const bytes=readFileSync(resolve(dirname(path),j.input));const identity=hash(JSON.stringify([hash(bytes),j.split]));valid(!seen.has(identity));seen.add(identity);identities.push([id,identity,threshold]);
    let d;try{d=decisions(bytes.toString('utf8'),j.split,threshold);}catch{/* Conflicting or unusable data is a failure, not an abstention. */}
    ids.forEach((key,n)=>{const service=d?.services[n]??null;methods[key].push(d?{id,status:'completed',decision:service?'alert':'abstain',service,...(n===3?{reason:d.reason,mad:d.mad,gap:d.gap}:{})}:{id,status:'failed'});});
  }
  return {version:1,key:hash(JSON.stringify(identities)),methods};
}
export function compare(batch,truth){
  valid(batch.version===1 && ['development','held-out','historical'].includes(truth.partition));
  const report={partition:truth.partition,key:batch.key,methods:{}};
  for(const method of ids){const items=batch.methods[method],score=(items,cases)=>{const s=evaluate({key:batch.key,items},{...truth,cases});return {...s,incorrect:s.alerts-s.hits};};
    const total=score(items,truth.cases);const byId=new Map(items.map(x=>[x.id,x]));const groups={};
    for(const field of ['application','fault']){const buckets=new Map();for(const row of truth.cases){const label=row[field]??'unspecified';valid(typeof label==='string' && /^[\w.-]{1,64}$/.test(label));if(!buckets.has(label))buckets.set(label,[]);buckets.get(label).push(row);}
      groups[field]=Object.fromEntries([...buckets].map(([key,cases])=>[key,score(cases.map(c=>byId.get(c.id)),cases)]));}
    report.methods[method]={total,...groups};
  }return report;
}
if(import.meta.main){try{const [op,a,b,...extra]=process.argv.slice(2);valid(!extra.length);let result;if(op==='predict' && !b)result=predict(authorizedManifest(a));else {valid(op==='score' && b);result=compare(json(a),json(b));}console.log(JSON.stringify(result));}catch{console.error('Comparison rejected.');process.exitCode=1;}}
