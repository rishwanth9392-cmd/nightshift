import test from 'node:test';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {mkdirSync,mkdtempSync,readFileSync,readdirSync,realpathSync,rmSync,symlinkSync,writeFileSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {investigate} from '../investigate.js';
import {check} from '../verify.js';
import {replay,replayIdentity} from '../replay.js';
const input = resolve('fixtures/synthetic.csv'), csv = readFileSync(input,'utf8');
function score(text,threshold=5) {
  const evidence = investigate(text,120,threshold);
  check(text,120,threshold,evidence);
  return evidence;
}
test('half-open windows, missing time and invalid cells never count as zero',()=>{
  const e = score(csv+'-1,1,1\n239, ,NaN\n240,1,1\n,99,99\nbad,8,8\n');
  assert.deepEqual(e.stats[0],{service:'checkoutservice_cpu',before:10,after:17.125,delta:7.125,nBefore:60,nAfter:60});
  assert.equal(e.invalidTimes,2); assert.equal(e.invalidValues,2);
  assert.equal(score(csv.replace('120,17.125,6','120,,Infinity')).status,'abstain');
  assert.throws(()=>score(csv+'120.0,1,2'),/duplicate timestamp/);
});
test('tie, nonpositive and small positive shifts abstain; compare before rounding',()=>{
  assert.equal(score(csv.replaceAll('17.125,6','17,11')).reason,'tied largest increase');
  for (const row of ['9,4','10,4','14.99999,6']) assert.equal(score(csv.replaceAll('17.125,6',row)).status,'abstain');
  assert.equal(score(csv,7.125).status,'alert');
});
test('even median uses both central values and disregards an outlier',()=>{
  const rows = Array.from({length:60},(_,i)=>`${120+i},${i < 30 ? 14 : i === 59 ? 1000 : 20},6`);
  const text = csv.split('120,17.125')[0]+rows.reverse().join('\n');
  assert.equal(score(text).delta,7);
});
test('independent checker rejects misreported numbers',()=>{
  const e = score(csv); e.stats[1].after++;
  assert.throws(()=>check(csv,120,5,e),assert.AssertionError);
});
function setup(t) {
  const out = mkdtempSync(join(tmpdir(),'nightshift-'));
  const previous=process.env.NIGHTSHIFT_INPUT_ROOT;
  process.env.NIGHTSHIFT_INPUT_ROOT=out;
  t.after(()=>{
    if(previous===undefined) delete process.env.NIGHTSHIFT_INPUT_ROOT;
    else process.env.NIGHTSHIFT_INPUT_ROOT=previous;
    rmSync(out,{recursive:true,force:true});
  });
  return {input,out,split:120};
}
test('replay reads only regular CSVs in the authorized roots',t=>{
  const args=setup(t), base=join(args.out,'allowed'), sibling=join(args.out,'allowed-other');
  mkdirSync(base); mkdirSync(sibling);
  process.env.NIGHTSHIFT_INPUT_ROOT=base;
  const inside=join(base,'allowed.csv'), outside=join(sibling,'outside.csv');
  for(const path of [inside,outside,join(base,'wrong.txt')]) writeFileSync(path,csv);
  mkdirSync(join(base,'directory.csv'));
  symlinkSync(outside,join(base,'link.csv'));
  symlinkSync(sibling,join(base,'linked-parent'));
  assert.equal(replayIdentity({...args,input:inside}).input,realpathSync(inside));
  assert.equal(replayIdentity(args).input,realpathSync(input));
  for(const disallowed of [outside,`${base}/../allowed-other/outside.csv`,join(base,'link.csv'),join(base,'linked-parent','outside.csv'),join(base,'directory.csv'),join(base,'wrong.txt'),null,'']){
    assert.throws(()=>replayIdentity({...args,input:disallowed}),/authorized directory|sanitized|invalid input/);
  }
});
test('kill after first durable receipt, restart and reuse it; identical rerun reuses both', {timeout:60000},async t=>{
  const args = setup(t);
  const child = fork(resolve('fixtures/pause.js'));
  child.send(args);
  t.after(()=>child.kill('SIGKILL'));
  const exited = once(child,'exit');
  const id = await Promise.race([once(child,'message').then(([id])=>id),exited.then(()=>{throw Error('child exited before checkpoint');})]);
  child.kill('SIGKILL'); assert.equal((await exited)[1],'SIGKILL');
  assert.equal(existsSync(join(args.out,'result.json')),false);
  const result = await replay(args);
  assert.deepEqual(JSON.parse(readFileSync(join(args.out,'result.json'))),{schemaVersion:1,status:'alert',service:'checkoutservice_cpu',delta:7.125,reason:'largest qualifying CPU increase',receiptIds:{investigator:id,verifier:result.receiptIds.verifier}});
  assert.ok(result.receiptIds.verifier); assert.deepEqual(await replay(args),result);
  const events = readFileSync(join(args.out,'events.jsonl'),'utf8').trim().split('\n').map(line=>JSON.parse(line));
  assert.equal(events.filter(e=>e.action==='completed' && e.step==='investigate').length,1);
  assert.ok(events.some(e=>e.action==='reused' && e.receiptId===id));
});
test('threshold and content change identity; damaged state and artifacts require fresh work',async t=>{
  const args = setup(t), first = await replay(args);
  const job = join(args.out,'jobs',readdirSync(join(args.out,'jobs'))[0]);
  writeFileSync(join(job,'checkpoint.json'),'{');
  const second = await replay(args); assert.notEqual(second.receiptIds.investigator,first.receiptIds.investigator);
  writeFileSync(join(job,'handoff.json'),'{}');
  const third = await replay(args); assert.notEqual(third.receiptIds.investigator,second.receiptIds.investigator);
  const abstention = await replay({...args,'min-delta':8});
  assert.equal(abstention.status,'abstain'); assert.equal(abstention.service,null); assert.equal(abstention.delta,null);
  const other = join(args.out,'changed.csv'); writeFileSync(other,csv.replaceAll('17.125','21'));
  assert.equal((await replay({...args,input:other})).delta,11);
  assert.equal(readdirSync(join(args.out,'jobs')).length,3);
});
test('failed governed step does not publish or checkpoint success',async t=>{
  const args = setup(t); args.input = join(args.out,'bad.csv'); writeFileSync(args.input,csv+'0,1,1');
  await assert.rejects(replay(args),/investigate failed/);
  const jobs = join(args.out,'jobs');
  assert.deepEqual(JSON.parse(readFileSync(join(jobs,readdirSync(jobs)[0],'checkpoint.json'))).data.steps,{});
  assert.equal(existsSync(join(args.out,'result.json')),false);
});
