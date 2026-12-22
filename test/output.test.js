import test from 'node:test';
import assert from 'node:assert/strict';
import {copyFileSync,mkdtempSync,writeFileSync,readFileSync,rmSync,symlinkSync,lstatSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {replay,sourceFingerprint} from '../replay.js';
import {spawnSync} from 'node:child_process';
function setup(t){const out=mkdtempSync(join(tmpdir(),'ns-owned-')); t.after(()=>rmSync(out,{recursive:true,force:true})); return {out,input:resolve('fixtures/synthetic.csv'),split:120};}
const json=p=>JSON.parse(readFileSync(p));
test('changing analysis bytes changes the fingerprint without a commit',t=>{
  const {out}=setup(t);
  for(const file of ['telemetry.js','investigate.js','verify.js','report.js','explain.js','replay.js','output.js','cli-paths.js','package-lock.json']) copyFileSync(file,join(out,file));
  assert.equal(sourceFingerprint(out),sourceFingerprint());
  writeFileSync(join(out,'verify.js'),'// changed analysis'); assert.notEqual(sourceFingerprint(out),sourceFingerprint());
});
test('owned CLI syntax failure and worker failure do not expose previous success',async t=>{
  const a=setup(t); await replay(a);
  const cli=spawnSync(process.execPath,['replay.js','--out',a.out,'--unknown'],{encoding:'utf8',env:{...process.env,NIGHTSHIFT_OUTPUT_ROOT:tmpdir()}});
  assert.equal(cli.status,1); assert.equal(json(join(a.out,'current.json')).status,'failed');
  await replay(a); const bad=join(a.out,'bad.csv'); writeFileSync(bad,'time,x_cpu\n1,1\n1,2');
  const previous=process.env.NIGHTSHIFT_INPUT_ROOT;
  process.env.NIGHTSHIFT_INPUT_ROOT=a.out;
  t.after(()=>{if(previous===undefined) delete process.env.NIGHTSHIFT_INPUT_ROOT; else process.env.NIGHTSHIFT_INPUT_ROOT=previous;});
  await assert.rejects(replay({...a,input:bad})); assert.equal(json(join(a.out,'current.json')).status,'failed');
  assert.ok(!existsSync(join(a.out,'report.md'))); assert.ok(!existsSync(join(a.out,'result.json')));
});
for (const name of ['report.md','result.json']) for (const link of [false,true]) test(`preserve foreign ${name}, symlink=${link}`,async t=>{
  const a=setup(t), path=join(a.out,name);
  if(link) symlinkSync('dangling',path); else writeFileSync(path,'unrelated');
  await assert.rejects(replay(a),/foreign|fresh/i);
  if(link) assert.ok(lstatSync(path).isSymbolicLink()); else assert.equal(readFileSync(path,'utf8'),'unrelated');
});
test('owned failed validation supersedes success without deleting archived result',async t=>{
  const a=setup(t), r=await replay(a), marker=join(a.out,'current.json'), old=json(marker);
  await assert.rejects(replay({...a,split:'private-value'}));
  assert.equal(json(marker).status,'failed'); assert.notEqual(old.attempt,json(marker).attempt);
  assert.deepEqual(json(join(a.out,'jobs',old.job,'result.json')),r);
  for(const name of ['report.md','result.json']) assert.ok(!existsSync(join(a.out,name)));
  const log=readFileSync(join(a.out,'events.jsonl'),'utf8'); assert.ok(!log.includes('private-value')); assert.equal(JSON.parse(log.trim().split('\n').at(-1)).action,'failed');
});
test('owned directory rejects replaced publication and excludes concurrent writer',async t=>{
  const a=setup(t); await replay(a,async()=>{await assert.rejects(replay(a),/busy/i);});
  const path=join(a.out,'result.json'); rmSync(path); symlinkSync(a.input,path);
  await assert.rejects(replay(a),/foreign/i); assert.ok(lstatSync(path).isSymbolicLink());
});
