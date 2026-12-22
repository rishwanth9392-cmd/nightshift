import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,mkdirSync,mkdtempSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {quality,decide} from '../quality.js';
const sha='ab'.repeat(20);
const row={app:{id:12526,slug:'sonarqubecloud'},name:'SonarCloud Code Analysis',head_sha:sha,status:'completed',conclusion:'success'};
const snap=(...rows)=>({check_runs:rows,total_count:rows.length});
test('allow only complete exact gate results',()=>{
  assert.equal(decide(snap(row),sha),'pass');
  assert.throws(()=>decide(snap(row),sha.slice(0,7)));
  for(const s of [null,snap(),snap(row,row),{...snap(row),total_count:2}]) assert.notEqual(decide(s,sha),'pass');
});
test('block wrong revision, impersonation and pending checks',()=>{
  for(const patch of [{head_sha:'f'.repeat(40)},{app:null},{app:{...row.app,id:1}},{name:'Other'},{status:'pending'},{conclusion:'skipped'}])
    assert.notEqual(decide(snap({...row,...patch}),sha),'pass');
});
test('Omega verifies a blocked decision without forwarding check text or overwriting output',async t=>{
  const root=mkdtempSync(join(tmpdir(),'quality-')),prior=process.env.NIGHTSHIFT_OUTPUT_ROOT;
  process.env.NIGHTSHIFT_OUTPUT_ROOT=root;
  t.after(()=>{
    if(prior===undefined) delete process.env.NIGHTSHIFT_OUTPUT_ROOT;
    else process.env.NIGHTSHIFT_OUTPUT_ROOT=prior;
    rmSync(root,{recursive:true,force:true});
  });
  const opts={sha,snapshot:join(root,'snapshot.json'),out:join(root,'result')};
  writeFileSync(opts.snapshot,JSON.stringify(snap({...row,conclusion:'failure',output:{summary:'PRIVATE_SENTINEL'}})));
  const result=await quality(opts);
  assert.equal(result.decision,'analysis-failed');
  assert.ok(result.receiptId);
  assert.match(result.handoff,/Tirion/);
  assert.ok(!JSON.stringify(result).includes('PRIVATE_SENTINEL'));
  await assert.rejects(quality(opts));
});
test('quality rejects unauthorized snapshots and the verifier accepts no path argument',async t=>{
  const root=mkdtempSync(join(tmpdir(),'quality-boundary-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const base=join(root,'allowed'), sibling=join(root,'allowed-other');
  mkdirSync(base); mkdirSync(sibling);
  const prior=process.env.NIGHTSHIFT_SNAPSHOT_ROOT;
  process.env.NIGHTSHIFT_SNAPSHOT_ROOT=base;
  t.after(()=>{if(prior===undefined) delete process.env.NIGHTSHIFT_SNAPSHOT_ROOT; else process.env.NIGHTSHIFT_SNAPSHOT_ROOT=prior;});
  const bytes=JSON.stringify(snap(row)), digest=createHash('sha256').update(bytes).digest('hex');
  const outside=join(sibling,'checks'), inside=join(base,'checks'), out=join(base,'review');
  writeFileSync(outside,bytes); writeFileSync(inside,bytes);
  symlinkSync(outside,join(base,'link'));
  symlinkSync(sibling,join(base,'linked-parent'));
  const verify=snapshot=>spawnSync(process.execPath,['quality.js','--verify',snapshot,sha,digest,'pass'],{encoding:'utf8'});
  assert.equal(verify(inside).status,1);
  for(const snapshot of [outside,`${base}/../allowed-other/checks`,join(base,'link'),join(base,'linked-parent','checks'),base]){
    await assert.rejects(quality({snapshot,sha,out}),/authorized directory/);
    assert.equal(verify(snapshot).status,1);
  }
  assert.ok(!existsSync(out));
});
