import {DatabaseSync} from 'node:sqlite';
import {randomUUID,createHash} from 'node:crypto';
import {appendFileSync,linkSync,lstatSync,mkdirSync,readFileSync,renameSync,rmSync,unlinkSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const names=['report.md','result.json'];
const signature='nightshift-replay-output/2\n';
const stat=p=>lstatSync(p,{throwIfNoEntry:false});
const digest=b=>createHash('sha256').update(b).digest('hex');
export function atomic(path,bytes) {
  const tmp=`${path}.${randomUUID()}.tmp`;
  try {writeFileSync(tmp,bytes,{flag:'wx',mode:0o600}); renameSync(tmp,path);} finally {rmSync(tmp,{force:true});}
}
function ownership(out) {
  mkdirSync(out,{recursive:true,mode:0o700});
  const owner=join(out,'.nightshift-owner');
  if (!stat(owner)) {
    for(const name of [...names,'current.json','jobs','events.jsonl','.nightshift-state']) {
      if(stat(join(out,name))) throw Error('foreign output; select a fresh path');
    }
    try {writeFileSync(owner,signature,{flag:'wx',mode:0o600});} catch(e){if(e.code!=='EEXIST') throw e;}
  }
  if(!stat(owner)?.isFile() || readFileSync(owner,'utf8')!==signature) throw Error('foreign ownership marker');
  const state=join(out,'.nightshift-state');
  mkdirSync(state,{recursive:true,mode:0o700});
  if(!stat(state).isDirectory()) throw Error('foreign state directory');
  return state;
}
function projections(out,state,marker) {
  const paths=[];
  for(const name of names) {
    const path=join(out,name), s=stat(path);
    if(!s) continue;
    const ref=marker && /^[a-f0-9-]{36}$/.test(marker.attempt) && stat(join(state,marker.attempt,name));
    if(!s.isFile() || !ref?.isFile() || s.ino!==ref.ino || s.dev!==ref.dev || digest(readFileSync(path))!==marker.hashes?.[name]) throw Error('foreign output; select a fresh path');
    paths.push(path);
  }
  return paths;
}
export function writerDatabase(directory) {
  const file=join(directory,'writer.sqlite');
  for(const suffix of ['', '-journal', '-wal', '-shm']) {
    const entry=stat(file+suffix);
    if(entry && (!entry.isFile() || entry.nlink!==1)) throw Error('foreign writer lock');
  }
  return new DatabaseSync(pathToFileURL(file));
}
export async function withAttempt(out,work) {
  const state=ownership(out), db=writerDatabase(state);
  try {
    try {db.exec('BEGIN EXCLUSIVE');} catch(e){if(e.errcode===5) throw Error('output busy'); throw e;}
    const current=join(out,'current.json'), previous=stat(current)?JSON.parse(readFileSync(current)):null;
    const attempt=randomUUID(), marker={attempt,status:'running'};
    const mark=()=>atomic(current,JSON.stringify(marker));
    const event=(action,step,receiptId)=>appendFileSync(join(out,'events.jsonl'),JSON.stringify({time:new Date().toISOString(),attempt,job:marker.job,action,step,receiptId})+'\n',{mode:0o600});
    const old=projections(out,state,previous);
    for(const path of old) unlinkSync(path);
    mark(); event('start');
    try {
      const {result,report}=await work({event,identify:job=>{marker.job=job; mark();}});
      const dir=join(state,attempt); mkdirSync(dir);
      marker.hashes={};
      for(const [name,bytes] of [[names[0],report],[names[1],JSON.stringify(result,null,2)+'\n']]) {
        atomic(join(dir,name),bytes); marker.hashes[name]=digest(bytes);
      }
      mark();
      for(const name of names) linkSync(join(dir,name),join(out,name));
      marker.status='completed'; mark(); event('finished'); return result;
    } catch(e){marker.status='failed'; mark(); event('failed'); for(const path of projections(out,state,marker)) unlinkSync(path); throw e;}
  } finally {db.close();}
}
