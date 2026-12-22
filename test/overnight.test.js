import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync,writeFileSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {overnight,offsetMs,readyJobs} from '../overnight.js';
import {recovery} from '../fixtures/queue-recovery.js';
import {dashboard} from '../dashboard.js';
const fixture=resolve('fixtures/synthetic.csv');
test('overnight schedule spaces real jobs through six elapsed hours',()=>{
  assert.deepEqual([0,1,2,3].map(i=>offsetMs('six-hours',i,4)),[0,7200000,14400000,21600000]);
  assert.equal(offsetMs('six-hours',0,1),21600000);
});
function setup(t){
  const dir=mkdtempSync(join(tmpdir(),'nightshift-queue-')), previous=process.env.NIGHTSHIFT_INPUT_ROOT;
  process.env.NIGHTSHIFT_INPUT_ROOT=dir;
  t.after(()=>{
    if(previous===undefined) delete process.env.NIGHTSHIFT_INPUT_ROOT;
    else process.env.NIGHTSHIFT_INPUT_ROOT=previous;
    rmSync(dir,{recursive:true,force:true});
  });
  return {dir,queue:join(dir,'private.json'),out:join(dir,'results'),mode:'dry-run'};
}
function manifest(a,inputs){writeFileSync(a.queue,JSON.stringify({version:1,jobs:inputs.map(input=>({split:120,input}))}));}
test('continuous mode rejects repeated recordings and finishes real work without pacing',async t=>{
  const a=setup(t);manifest(a,[fixture,fixture]);assert.throws(()=>readyJobs(a.queue),/repeated/);
  const other=join(a.dir,'next.csv');writeFileSync(other,readFileSync(fixture,'utf8').replaceAll('17.125','19'));
  manifest(a,[fixture,other]);const state=await overnight({...a,mode:'continuous'});
  assert.equal(state.waitingSeconds,0);assert.ok(state.processingSeconds>0 && state.processingSeconds<=state.elapsedSeconds);assert.equal(state.status,'finished');
});
test('queue SIGKILL/restart skips finished job, reuses interrupted investigator receipt',async t=>{
  const a=setup(t); const proof=await recovery(a.out); assert.deepEqual(proof.decisions,['alert','abstain']);
  const report=readFileSync(join(a.out,'morning.md'),'utf8');
  for(const match of report.matchAll(/\]\(([^)]+)\)/g)) assert.ok(existsSync(join(a.out,match[1])));
  const html=dashboard(a.out);
  assert.match(html,/\+7\.125 CPU units, meeting the configured minimum/);
  assert.match(html,/\+7\.125 CPU units, below the configured minimum/);
  assert.match(html,/1 interrupted-session restart\(s\); 1 completed-job skip\(s\)/);
});
test('queue continues after failure, redacts private input, retries failed job and repairs corrupt artifacts',async t=>{
  const a=setup(t), missing=join(a.dir,'secret-input.csv'); manifest(a,[missing,fixture]);
  const first=await overnight(a); assert.equal(first.status,'finished-with-failures'); assert.equal(first.failureCount,1);
  for(const name of ['progress.json','morning.md','queue-events.jsonl']){
    const text=readFileSync(join(a.out,name),'utf8'); assert.ok(!text.includes(a.dir) && !text.includes('secret-input'));
  }
  writeFileSync(missing,readFileSync(fixture));
  const good=await overnight(a); assert.equal(good.status,'finished'); assert.deepEqual(first.items[1],good.items[1]);
  const result=join(a.out,'replays/case-1/jobs',good.items[0].job,'result.json'); writeFileSync(result,'{}');
  await overnight(a); assert.equal(JSON.parse(readFileSync(result)).service,'checkoutservice_cpu');
  writeFileSync(missing,readFileSync(fixture,'utf8').replaceAll('17.125','21')); const changed=await overnight(a);
  assert.equal(changed.items[0].delta,11); assert.notEqual(changed.items[0].job,good.items[0].job);
});
test('refuses conflicting writer, changed queue, foreign output and ambiguous mode',async t=>{
  const a=setup(t); manifest(a,[fixture]); const run=await overnight(a,async()=>assert.rejects(overnight(a),/queue busy/)); assert.equal(run.status,'finished');
  manifest(a,[fixture,fixture]); await assert.rejects(overnight(a),/different queue/);
  await assert.rejects(overnight({...a,out:a.dir}),/fresh queue output/);
  await assert.rejects(overnight({...a,mode:undefined}),/duration mode/);
});
