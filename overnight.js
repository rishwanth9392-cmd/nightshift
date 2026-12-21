import {defineHarness} from '@future-agi/omega-sdk';
import {authorizedManifest,outputDirectory} from './cli-paths.js';
import {randomUUID} from 'node:crypto';
import {appendFileSync,existsSync,lstatSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {parseArgs} from 'node:util';
import {replay,replayIdentity} from './replay.js';
import {localModel,triage} from './triage.js';
import {atomic,writerDatabase} from './output.js';
import {hash,hashes,intact,json,location} from './queue-evidence.js';
const modulePath=name=>fileURLToPath(new URL(name,import.meta.url));
const sixHours=21600000, auditInterval=300000;
const utc=()=>new Date().toISOString();
export function offsetMs(mode,index,count){
  const duration=mode==='six-hours'?sixHours:1000;
  return count===1?(mode==='six-hours'?duration:0):duration*index/(count-1);
}
function loadQueue(path){
  const manifest=json(path);
  if(manifest.version!==1 || !Array.isArray(manifest.jobs) || !manifest.jobs.length) throw Error('invalid queue');
  return manifest.jobs.map(j=>{
    if(!j || Object.keys(j).some(k=>!['input','split','minDelta'].includes(k)) || typeof j.input!=='string' || !j.input.endsWith('.csv') || !Number.isSafeInteger(j.split) || (j.minDelta!==undefined && (!Number.isFinite(j.minDelta) || j.minDelta<0))) throw Error('invalid queue');
    return {input:resolve(dirname(path),j.input),split:j.split,'min-delta':j.minDelta??5};
  });
}
export function readyJobs(queue){
  const jobs=loadQueue(resolve(queue)),seen=new Set();
  for(const options of jobs){const {config}=replayIdentity(options);if(seen.has(config.inputHash))throw Error('repeated recording');seen.add(config.inputHash);}
  if(jobs.length<2)throw Error('continuous mode needs distinct recordings');
  return jobs;
}
function lock(root,key){
  mkdirSync(root,{recursive:true,mode:0o700});
  if(!lstatSync(root).isDirectory()) throw Error('select a fresh queue output');
  const marker=join(root,'.overnight-owner');
  if(!existsSync(marker)){
    if(readdirSync(root).length) throw Error('select a fresh queue output');
    writeFileSync(marker,key,{flag:'wx',mode:0o600});
  }
  if(!lstatSync(marker).isFile() || readFileSync(marker,'utf8')!==key) throw Error('output belongs to a different queue or mode');
  const db=writerDatabase(root);
  try {db.exec('BEGIN EXCLUSIVE'); return db;} catch {db.close(); throw Error('queue busy');}
}
function render(state){
  const lines=['# Overnight morning report','',`Mode: ${state.mode}; execution: ${state.execution}; session: ${state.status}.`,
    `Started ${state.started}; last update ${state.updated}. [Timestamped activity and failures](queue-events.jsonl).`,''];
  for(const [heading,status] of [['Findings','alert'],['Abstentions','abstain'],['Failures','failed'],['Unfinished','pending']]){
    lines.push(`## ${heading}`,'');
    const group=state.items.filter(x=>(x.status==='completed'?x.decision:x.status)===(status) || (status==='pending' && x.status==='running'));
    if(!group.length) lines.push('None.');
    for(const x of group){
      if(x.status==='completed'){
        const path=location(x);
        lines.push(`- ${x.id}: ${x.service?`${x.service} +${x.delta} CPU units`:x.reason}. [Report](${path}/report.md) · [Result and receipts](${path}/result.json).`);
      } else lines.push(`- ${x.id}: ${x.status}${x.failureStage?` during ${x.failureStage}`:''}. [Attempt log](queue-events.jsonl).`);
    }
    lines.push('');
  }
  lines.push(`Recorded job failures across sessions: ${state.failureCount}.`, 'CPU rank is a symptom, not a diagnosis. Compare traffic and latency; inspect sampling coverage for abstentions.');
  return lines.join('\n')+'\n';
}
export async function overnight({queue,out,mode,modelName},afterInvestigation){
  if(!['six-hours','dry-run','continuous'].includes(mode)) throw Error('select exactly one duration mode');
  const jobs=mode==='continuous'?readyJobs(queue):loadQueue(resolve(queue)),root=resolve(out);
  if(mode==='six-hours' && jobs.length<2) throw Error('six-hour schedule needs multiple jobs');
  const model=modelName?localModel(modelName):null;
  const key=hash(JSON.stringify(['queue/1',jobs,mode,modelName??null,hash(readFileSync(modulePath('triage.js')))]));
  const db=lock(root,key), session=randomUUID(), clock=performance.now(), statePath=join(root,'progress.json');
  const event=(action,data={})=>appendFileSync(join(root,'queue-events.jsonl'),JSON.stringify({time:utc(),session,action,...data})+'\n',{mode:0o600});
  let harness,state;
  const save=()=>{state.updated=utc(); atomic(statePath,JSON.stringify(state)); atomic(join(root,'morning.md'),render(state));};
  try {
    state=existsSync(statePath)?json(statePath):{key,failureCount:0,items:jobs.map((_,i)=>({id:`case-${i+1}`,status:'pending'}))};
    if(state.key!==key || state.items.length!==jobs.length) throw Error('invalid queue state');
    const interrupted=state.status==='running';
    Object.assign(state,{session,mode,execution:model?'local Omega triage':'deterministic Omega replay',started:utc(),status:'running',elapsedSeconds:null,processingSeconds:0,waitingSeconds:0});
    event('session-start',{mode,interrupted});
    const pending=[];
    for(const [i,x] of state.items.entries()){
      if(x.id!==`case-${i+1}`) throw Error('invalid job identity');
      let expected;
      try {expected=replayIdentity(jobs[i]).job;} catch { /* unavailable input is a job failure, not a queue failure */ }
      if(x.status==='completed' && x.job===expected && intact(root,x)){event('skipped',{id:x.id,job:x.job}); continue;}
      state.items[i]={id:x.id,status:'pending'}; pending.push(i);
    }
    save();
    harness=await defineHarness({name:'overnight-auditor',rootDir:join(root,'.omega')}).start();
    async function audit(){
      const {receipt}=await harness.runGovernedCommand({command:process.execPath,args:[modulePath('queue-evidence.js')],files:{'audit-context.json':JSON.stringify({root})},label:'verify-queue-artifacts'});
      event('evidence-audit',{status:receipt.status,receiptId:receipt.id});
      if(receipt.status!=='passed') throw Error('queue evidence audit failed');
    }
    let lastAudit=clock;
    for(const [n,i] of pending.entries()){
      const due=mode==='continuous'?clock:clock+offsetMs(mode,n,pending.length);
      while(performance.now()<due){const start=performance.now();await sleep(Math.min(auditInterval,Math.ceil(due-start)));state.waitingSeconds+=(performance.now()-start)/1000;await audit();}
      if(mode==='continuous' && performance.now()-lastAudit>=auditInterval){await audit();lastAudit=performance.now();}
      const processing=performance.now();
      const x=state.items[i],opts={...jobs[i],out:join(root,'replays',x.id)};
      x.status='running'; save(); event('job-start',{id:x.id});
      let stage=model?'checked triage':'governed replay';
      try {
        let fact;
        if(model) fact=(await triage(opts,model)).finding;
        else await replay(opts,id=>afterInvestigation?.(x.id,id),e=>{fact=e;});
        stage='evidence validation';
        if(replayIdentity(opts).job!==fact.job) throw Error('input changed');
        x.job=fact.job; x.hashes=hashes(root,x);
        Object.assign(x,{status:'completed',decision:fact.status,reason:fact.reason,service:fact.service,delta:fact.delta});
      } catch {x.status='failed'; x.failureStage=stage; state.failureCount++;}
      state.processingSeconds+=(performance.now()-processing)/1000;
      save(); event(x.status,{id:x.id,job:x.job,decision:x.decision,failureStage:x.failureStage});
    }
    await audit();
    state.status=state.items.some(x=>x.status==='failed')?'finished-with-failures':'finished';
    state.elapsedSeconds=(performance.now()-clock)/1000;
    save(); event('session-end',{status:state.status,elapsedSeconds:state.elapsedSeconds}); return state;
  } catch(e){if(state?.session===session){state.status='failed'; save(); event('session-failed');} throw e;}
  finally {try {await harness?.stop();} finally {db.close();}}
}
if(import.meta.main){
  try {
    const {values:v}=parseArgs({options:{queue:{type:'string'},out:{type:'string'},'local-model':{type:'string'},'six-hours':{type:'boolean'},'dry-run':{type:'boolean'},continuous:{type:'boolean'},preflight:{type:'boolean'}}});
    const selected=['dry-run','six-hours','continuous','preflight'].filter(k=>v[k]);
    if(selected.length!==1) throw Error('select exactly one duration mode');
    const queue=authorizedManifest(v.queue);
    if(v.preflight){console.log(`${readyJobs(queue).length} distinct readable inputs; duration not certified`);process.exit(0);}
    const s=await overnight({queue,out:outputDirectory(v.out),modelName:v['local-model'],mode:selected[0]});
    console.log(`${s.mode}: ${s.status}; see morning.md and queue-events.jsonl`); if(s.status!=='finished') process.exitCode=1;
  } catch(e){const safe=['queue busy','invalid queue','select a fresh queue output','output belongs to a different queue or mode','select exactly one duration mode'];console.error(safe.includes(e.message)?e.message:'Queue failed; inspect the private run directory.');process.exitCode=1;}
}
