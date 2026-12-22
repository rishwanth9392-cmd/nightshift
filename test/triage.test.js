import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {scriptedTriage} from '../fixtures/scripted-triage-model.js';
import {triage,localModel} from '../triage.js';
function setup(t){const out=mkdtempSync(join(tmpdir(),'ns-agent-'));t.after(()=>rmSync(out,{recursive:true,force:true}));return {out,input:resolve('fixtures/synthetic.csv'),split:120};}
test('scripted Omega agents hand off only checked findings and references; repeated run reuses receipts',async t=>{
  const a=setup(t), m=scriptedTriage();
  const runs=[];
  const report=await triage(a,m,run=>runs.push(run));
  assert.equal(report.finding.delta,7.125); assert.match(report.finding.commit,/^[a-f\d]{40}$/); assert.match(report.finding.fingerprint,/^[a-f\d]{64}$/);
  assert.match(report.nextCheck,/request volume/); assert.equal(report.finding.job,JSON.parse(readFileSync(join(a.out,'current.json'))).job);
  assert.deepEqual(m.seen.map(s=>s.role),['investigator','investigator','reviewer','reviewer']);
  assert.deepEqual(m.seen.map(s=>s.toolChoice==='none'),[false,true,false,true]);
  assert.ok(m.seen.every(s=>s.temperature===0));
  assert.equal(runs.length,1); assert.ok(runs[0].id);
  assert.ok(Date.parse(runs[0].startedAt)<=Date.parse(runs[0].endedAt));
  assert.ok(!JSON.stringify(m.seen).includes(a.input)); assert.ok(!JSON.stringify(m.seen).includes(a.out));
  assert.deepEqual(await triage(a,scriptedTriage()),report);
});
test('altered handoff never reaches reviewer; wrong reference fails; retry uses checked replay',async t=>{
  const a=setup(t), m=scriptedTriage('altered'); await assert.rejects(triage(a,m));
  assert.ok(!m.seen.some(x=>x.role==='reviewer'));
  const ids=JSON.parse(readFileSync(join(a.out,'result.json'))).receiptIds;
  await assert.rejects(triage(a,scriptedTriage('wrong-id')));
  assert.deepEqual((await triage(a,scriptedTriage())).finding.receiptIds,ids);
});
test('extra tool call after checked replay produces no review or success evidence',async t=>{
  const a=setup(t), m=scriptedTriage('extra-tool');
  let verified=false;
  await assert.rejects(triage(a,m,()=>{verified=true;}),/investigator handoff/);
  assert.ok(!verified && m.seen.every(x=>x.role==='investigator'));
});
test('abstention survives review; no model is not an AI result',async t=>{
  const a=setup(t); assert.throws(()=>localModel(),/No local model/); await assert.rejects(triage(a),/No local model/);
  const r=await triage({...a,'min-delta':8},scriptedTriage()); assert.equal(r.finding.status,'abstain'); assert.equal(r.finding.service,null); assert.match(r.nextCheck,/Abstain/);
});
