import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readdirSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {capture,annotationSummary,handoff,proposalScope,review,qualityDisposition} from '../engineering.js';
import {boundedTask} from '../operator-handoff.js';
const sha='a'.repeat(40);
test('public quality lookup sends no auth and a passing gate creates no work',async()=>{
 const cached=await capture(sha,'must-not-be-sent',async(url,opts)=>{
   assert.match(url,new RegExp(sha));assert.equal(opts.headers.Authorization,undefined);return Response.json({total_count:0,check_runs:[]});
 },{publicRead:true});
 assert.equal(cached.total_count,0);
 assert.equal(qualityDisposition('pass','public'),'NO_ACTION');
 assert.equal(qualityDisposition('pass','authenticated'),'NO_ACTION');
 assert.equal(qualityDisposition('pass','offline'),'REQUEST_MORE_EVIDENCE');
 assert.equal(qualityDisposition('analysis-failed','public'),'REQUEST_MORE_EVIDENCE');
 assert.equal(qualityDisposition('analysis-failed','authenticated'),'PREPARE_HANDOFF');
});
test('only bounded annotation counts and levels leave the retrieval adapter',async()=>{
 const run={id:1,output:{annotations_count:1}};
 const meta=await annotationSummary(run,'test',async()=>Response.json([{annotation_level:'warning',path:'/private/sentinel',message:'untrusted'}]));
 assert.deepEqual(meta,{status:'complete',count:1,levels:{notice:0,warning:1,failure:0}});
 assert.deepEqual(await annotationSummary(run,'test',async()=>Response.json([])),{status:'unavailable'});
});
test('operator boundary re-derives argv and rejects modified or unbacked tasks',()=>{
 const task=handoff('analysis-failed',true,sha),workflow={sha,repository:task.repository,transitions:[{state:'PREPARE_HANDOFF',evidence:sha,receipt:'receipt-1'},{state:'AWAIT_REVIEW'}]};
 assert.deepEqual(boundedTask(task,workflow),task);assert.throws(()=>boundedTask({...task,operatorArgv:['sh']},workflow));assert.throws(()=>boundedTask(task,{...workflow,transitions:[]}));
});
test('no arbitrary task, offline dispatch, wrong repo or unsupported proposal',async()=>{
  for(const args of [['analysis-failed',false,sha],['incomplete',true,sha],['analysis-failed',true,';']])assert.equal(handoff(...args),null);
  assert.deepEqual(handoff('analysis-failed',true,sha).allowedFiles,['DEMO-GUIDE.md']);
  assert.throws(()=>proposalScope(sha,'--all'));assert.throws(()=>proposalScope(sha,sha));
  await assert.rejects(capture(sha,'token',async()=>Response.json({check_runs:[{id:1,url:'other'}]})));
  const task=handoff('analysis-failed',true,sha);assert.ok(task.operatorArgv.includes('--deny-tool'));assert.equal(task.maxAttempts,1);
  const run={name:'SonarCloud Code Analysis',id:1,url:'https://api.github.com/repos/rishwanth9392-cmd/nightshift/check-runs/1',status:'completed',started_at:'2000-01-01',completed_at:'2000-01-02'};
  await assert.rejects(capture(sha,'token',async()=>Response.json({check_runs:[run]})));
  await assert.rejects(capture(sha,''));
});
test('Git review accepts only literal full commit IDs before invoking Git',async()=>{
  for(const value of ['HEAD','a'.repeat(39),sha+'\n','-n',sha+'^',null,[sha]]){
    assert.throws(()=>proposalScope(sha,value),{message:'Review evidence rejected'});
    assert.throws(()=>proposalScope(value,sha),{message:'Review evidence rejected'});
    if(value!==null) await assert.rejects(review({review:true,'public-read':true,'quality-revision':value,input:'fixtures/synthetic.csv',split:'120'}),{message:'Review evidence rejected'});
  }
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
