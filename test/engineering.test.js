import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readdirSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {capture,handoff,proposalScope,review} from '../engineering.js';
const sha='a'.repeat(40);
test('no arbitrary task, offline dispatch, wrong repo or unsupported proposal',async()=>{
  for(const args of [['analysis-failed',false,sha],['incomplete',true,sha],['analysis-failed',true,';']])assert.equal(handoff(...args),null);
  assert.deepEqual(handoff('analysis-failed',true,sha).allowedFiles,['DEMO-GUIDE.md']);
  assert.throws(()=>proposalScope(sha,'--all'));assert.throws(()=>proposalScope(sha,sha));
  await assert.rejects(capture(sha,'token',async()=>Response.json({check_runs:[{id:1,url:'other'}]})));
  await assert.rejects(capture(sha,''));
});
test('corrupt snapshot blocks; recovered replay reuses verified receipts and offline gate stays pending',async t=>{
  const root=mkdtempSync(join(tmpdir(),'engineering-')),prev=process.env.NIGHTSHIFT_OUTPUT_ROOT;process.env.NIGHTSHIFT_OUTPUT_ROOT=root;
  t.after(()=>{if(prev===undefined)delete process.env.NIGHTSHIFT_OUTPUT_ROOT;else process.env.NIGHTSHIFT_OUTPUT_ROOT=prev;rmSync(root,{recursive:true,force:true});});
  const snapshot=join(root,'checks'),out=join(root,'review'),opts={review:true,snapshot,out,input:'fixtures/synthetic.csv',split:'120'};
  writeFileSync(snapshot,'[');assert.equal(await review(opts),'BLOCKED');
  const head=execFileSync('/usr/bin/git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
  writeFileSync(snapshot,JSON.stringify({total_count:1,check_runs:[{name:'SonarCloud Code Analysis',head_sha:head,app:{id:12526,slug:'sonarqubecloud'},status:'completed',conclusion:'success'}]}));
  assert.equal(await review(opts),'REQUEST_MORE_EVIDENCE');
  const journals=readdirSync(out).filter(x=>/^[a-f\d-]{36}$/.test(x)).map(x=>JSON.parse(readFileSync(join(out,x,'workflow.json'))));
  assert.equal(journals.length,2);assert.equal(journals[0].transitions[1].receipt,journals[1].transitions[1].receipt);
});
