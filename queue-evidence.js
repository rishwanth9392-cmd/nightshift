import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
export const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
export const json=path=>JSON.parse(readFileSync(path));
export const files=['result.json','report.md','handoff.json','checkpoint.json'];
export function location(item){
  if(!/^case-\d+$/.test(item.id) || !/^[a-f0-9]{64}$/.test(item.job)) throw Error('invalid evidence reference');
  return `replays/${item.id}/jobs/${item.job}`;
}
export function hashes(root,item){
  return files.map(file=>hash(readFileSync(join(root,location(item),file))));
}
export function intact(root,item){
  try {return JSON.stringify(hashes(root,item))===JSON.stringify(item.hashes);} catch{return false;}
}
// Omega-governed read-only audit. No filenames or raw evidence on stdout/stderr.
if(import.meta.main){
  try {
    const {root}=json('audit-context.json');
    if(!json(join(root,'progress.json')).items.filter(x=>x.status==='completed').every(x=>intact(root,x))) process.exitCode=1;
  } catch {process.exitCode=1;}
}
