// Local recovery drill only: SIGKILL a real worker host; never run the six-hour schedule here.
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {existsSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {outputDirectory} from '../cli-paths.js';
import {fileURLToPath} from 'node:url';
import {overnight} from '../overnight.js';
const self=fileURLToPath(import.meta.url);
const queue=fileURLToPath(new URL('queue.json',import.meta.url));
const read=p=>JSON.parse(readFileSync(p));
const events=p=>readFileSync(p,'utf8').trim().split('\n').map(line=>JSON.parse(line));
export async function recovery(out){
  if(existsSync(join(out,'progress.json'))) throw Error('recovery drill needs a fresh output');
  const child=fork(self,['--child']);
  child.send({out});
  const exited=once(child,'exit');
  let timeout;
  try {
    const receipt=await Promise.race([once(child,'message').then(([id])=>id),exited.then(()=>{throw Error('child exited before checkpoint');}),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('checkpoint timeout')),30000);})]);
    const before=read(join(out,'progress.json'));
    assert.deepEqual(before.items.map(x=>x.status),['completed','running']);
    child.kill('SIGKILL'); assert.equal((await exited)[1],'SIGKILL');
    const run=await overnight({queue,out,mode:'dry-run'});
    assert.equal(run.status,'finished');
    const after=read(join(out,'progress.json'));
    assert.equal(after.status,'finished'); assert.deepEqual(after.items[0],before.items[0]);
    const journal=events(join(out,'queue-events.jsonl'));
    assert.equal(journal.filter(e=>e.action==='job-start' && e.id==='case-1').length,1);
    assert.ok(journal.some(e=>e.action==='skipped' && e.id==='case-1'));
    const log=events(join(out,'replays/case-2/events.jsonl'));
    assert.equal(log.filter(e=>e.action==='completed' && e.step==='investigate').length,1);
    assert.ok(log.some(e=>e.action==='reused' && e.step==='investigate' && e.receiptId===receipt));
    const r=read(join(out,'replays/case-2/result.json')); assert.equal(r.receiptIds.investigator,receipt);
    return {skipped:after.items[0].id,resumed:after.items[1].id,receipt,decisions:after.items.map(x=>x.decision)};
  } finally {clearTimeout(timeout); if(child.exitCode===null && child.signalCode===null) child.kill('SIGKILL');}
}
if(import.meta.main){
  if(process.argv[2]==='--child'){
    if(!process.connected) throw Error('recovery worker requires parent IPC');
    const [{out}]=await once(process,'message');
    await overnight({queue,out,mode:'dry-run'},async(id,receipt)=>{
      if(id==='case-2'){process.send(receipt); await new Promise(()=>setInterval(()=>{},60000));}
    });
  } else console.log(JSON.stringify(await recovery(outputDirectory(process.argv[2]))));
}
