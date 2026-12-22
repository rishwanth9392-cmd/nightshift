import {execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {mkdirSync, writeFileSync, readFileSync, existsSync, realpathSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {quality,decide} from './quality.js';
import {outputDirectory} from './cli-paths.js';
import {atomic, writerDatabase} from './output.js';
import {replay,replayIdentity} from './replay.js';

const repository='rishwanth9392-cmd/nightshift';
const root=fileURLToPath(new URL('.',import.meta.url));
const gitOptions={cwd:root,encoding:'utf8',shell:false,timeout:10000,maxBuffer:1048576,stdio:['ignore','pipe','pipe']};
const requireThat=value=>{if(!value)throw Error('Review evidence rejected');};
const isSha=value=>typeof value==='string' && /^[a-f0-9]{40}$/.test(value);
// The repository and API host are operator policy, never taken from check text.
export async function capture(sha,token,request=fetch,{publicRead=false}={}){
  requireThat(isSha(sha) && (publicRead || token));
  const headers={Accept:'application/vnd.github+json'};
  if(!publicRead)headers.Authorization=`Bearer ${token}`;
  const response=await request(`https://api.github.com/repos/${repository}/commits/${sha}/check-runs?filter=all&per_page=100`,{redirect:'error',signal:AbortSignal.timeout(15000),headers});
  requireThat(response.ok && !response.headers.get('link')?.includes('rel="next"'));
  let size=0;const chunks=[];
  for await(const part of response.body){size+=part.length;requireThat(size<=4194304);chunks.push(part);}
  const snapshot=JSON.parse(Buffer.concat(chunks).toString('utf8'));
  for(const run of snapshot.check_runs){
    requireThat(Number.isSafeInteger(run.id) && run.url===`https://api.github.com/repos/${repository}/check-runs/${run.id}`);
    if(run.name==='SonarCloud Code Analysis' && run.status==='completed'){
      const end=Date.parse(run.completed_at),start=Date.parse(run.started_at),now=Date.now();
      requireThat(start<=end && end<=now && now-end<=86400000);
    }
  }
  return snapshot;
}
// Check annotations are optional; never retain paths, rule prose or arbitrary commands in tasks.
export async function annotationSummary(run,token,request=fetch){
  if(!token || !Number.isSafeInteger(run?.id) || run.id<=0)return {status:'unavailable'};
  const count=run.output?.annotations_count;
  if(!Number.isSafeInteger(count)||count<0||count>100)return {status:'unavailable'};
  if(!count)return {status:'complete',count:0};
  try{
    const response=await request(`https://api.github.com/repos/${repository}/check-runs/${run.id}/annotations?per_page=100`,{redirect:'error',signal:AbortSignal.timeout(10000),headers:{Authorization:`Bearer ${token}`,Accept:'application/vnd.github+json'}});
    requireThat(response.ok && !response.headers.get('link')?.includes('rel="next"'));
    const chunks=[];let size=0;for await(const bytes of response.body){size+=bytes.length;requireThat(size<=1048576);chunks.push(bytes);}
    const rows=JSON.parse(Buffer.concat(chunks).toString('utf8'));requireThat(Array.isArray(rows)&&rows.length===count);
    const levels={notice:0,warning:0,failure:0};for(const row of rows){requireThat(Object.hasOwn(levels,row.annotation_level));levels[row.annotation_level]++;}
    return {status:'complete',count,levels};
  }catch{return {status:'unavailable'};}
}
export function handoff(decision,live,sha){
  if(!live || decision!=='analysis-failed' || !isSha(sha))return null;
  return {status:'PENDING',template:'document-failed-quality-check/v1',repository,revision:sha,allowedFiles:['DEMO-GUIDE.md'],instruction:'Investigate the failed check and propose a runbook clarification, only if supported. Human review required.',executionAttempts:0,maxAttempts:1,operatorArgv:['tirion','--deny-tool','*','--no-subagents','--no-memory-auto-save','--max-model-requests','1','--timeout','60','--prompt-permission-mode','fail-on-ask','--prompt',`For NightShift revision ${sha}, a completed SonarCloud check failed. Draft a short DEMO-GUIDE.md runbook paragraph for reviewing this failed check. No specific issue or cause is known. Do not run commands or claim a correction.`]};
}
export function proposalScope(base,proposed){
  if(typeof base!=='string' || !/^[a-f0-9]{40}$/.test(base) ||
     typeof proposed!=='string' || !/^[a-f0-9]{40}$/.test(proposed)) throw Error('Review evidence rejected');
  const parents=execFileSync('/usr/bin/git',['rev-list','--parents','-n','1','--end-of-options',proposed,'--'],gitOptions);
  requireThat(parents.trimEnd()===`${proposed} ${base}`);
  const changes=execFileSync('/usr/bin/git',['diff','--no-ext-diff','--no-textconv','--no-renames','--name-status','--end-of-options',base,proposed,'--'],gitOptions);
  requireThat(changes.trimEnd()==='M\tDEMO-GUIDE.md');
  const entry=execFileSync('/usr/bin/git',['ls-tree',proposed,'--','DEMO-GUIDE.md'],gitOptions);
  requireThat(entry.startsWith('100644 blob '));
  return execFileSync('/usr/bin/git',['diff','--no-ext-diff','--no-textconv','--end-of-options',base,proposed,'--','DEMO-GUIDE.md'],gitOptions).trimEnd();
}
export function qualityDisposition(decision,source){
  if(source==='offline')return 'REQUEST_MORE_EVIDENCE';
  if(decision==='pass')return 'NO_ACTION';
  if(decision==='analysis-failed' && source==='authenticated')return 'PREPARE_HANDOFF';
  return 'REQUEST_MORE_EVIDENCE';
}
export async function review(v){
  const publicRead=v['public-read']===true;
  requireThat(v.review && [v.live,publicRead,v.snapshot].filter(Boolean).length===1 && (!v['quality-revision'] || publicRead) && (!v.proposal || v.live));
  const identity=replayIdentity(v),head=identity.config.commit,job=identity.job;
  const sha=v['quality-revision']??head;
  if(publicRead){
    if(typeof sha!=='string' || !/^[a-f0-9]{40}$/.test(sha) || !/^[a-f0-9]{40}$/.test(head)) throw Error('Review evidence rejected');
    execFileSync('/usr/bin/git',['merge-base','--is-ancestor','--',sha,head],gitOptions);
  }
  const source=publicRead?'public':v.live?'authenticated':'offline';
  const dir=outputDirectory(v.out),marker=join(dir,'.engineering-owner');
  if(!existsSync(dir)){mkdirSync(dir,{mode:0o700});writeFileSync(marker,job,{flag:'wx',mode:0o600});}
  requireThat(realpathSync(dir)===realpathSync(resolve(dir,'..'))+'/'+dir.split('/').at(-1) && readFileSync(marker,'utf8')===job);
  const db=writerDatabase(dir);
  try{
    db.exec('BEGIN EXCLUSIVE');
    const attempt=randomUUID(),run=join(dir,attempt);mkdirSync(run,{mode:0o700});
    const transitions=[];
    function step(state,reason,evidence,receipt=null){
      transitions.push({time:new Date().toISOString(),job,state,reason,evidence,receipt});
      atomic(join(run,'workflow.json'),JSON.stringify({attempt,repository,sha,head,source,transitions}));
    }
    try{
      step('INVESTIGATE','Start or revalidate saved replay',job);
      let fact;await replay({...v,out:join(dir,'replay')},id=>step('VERIFY','Investigator evidence available',job,id),result=>{fact=result;});
      requireThat(fact.job===job);
      if(fact.status==='abstain')step('ABSTAIN','No unique qualifying service symptom',job,fact.receiptIds.verifier);
      step('CHECK_QUALITY','Review code independently of CPU evidence',sha,fact.receiptIds.verifier);
      async function gate(revision,label){
        let snapshot=v.snapshot;
        if(v.live||publicRead){snapshot=join(run,label+'.json');const data=await capture(revision,process.env.GH_TOKEN,fetch,{publicRead});writeFileSync(snapshot,JSON.stringify(data),{flag:'wx',mode:0o600});
          if(!publicRead && ['pass','analysis-failed'].includes(decide(data,revision))){const runInfo=data.check_runs.find(r=>r.name==='SonarCloud Code Analysis');const metadata=await annotationSummary(runInfo,process.env.GH_TOKEN);atomic(join(run,label+'-annotations.json'),JSON.stringify({revision,checkId:runInfo.id,...metadata}));}
        }
        return quality({sha:revision,snapshot,out:join(run,label)});
      }
      if(v.live||publicRead){
        const current=execFileSync('/usr/bin/git',['rev-parse','HEAD'],gitOptions).trimEnd();
        const status=execFileSync('/usr/bin/git',['-c','core.fsmonitor=false','status','--porcelain'],gitOptions).trimEnd();
        const origin=execFileSync('/usr/bin/git',['remote','get-url','origin'],gitOptions).trimEnd();
        requireThat(current===head && status==='' && [`https://github.com/${repository}`,`https://github.com/${repository}.git`,`git@github.com:${repository}.git`].includes(origin));
      }
      const base=await gate(sha,'base');
      const disposition=qualityDisposition(base.decision,source);
      step('QUALITY_RESULT',base.decision,sha,base.receiptId);
      if(disposition!=='PREPARE_HANDOFF'){
        step(disposition,disposition==='NO_ACTION'?'Passing check; no engineering task justified':source==='offline'?'Offline evidence is not release authorization':'No actionable verified finding',sha,base.receiptId);
        return disposition;
      }
      const task=handoff(base.decision,true,sha);
      step('PREPARE_HANDOFF','Verified check failure; no code cause inferred',sha,base.receiptId);
      atomic(join(run,'handoff.json'),JSON.stringify(task));step('AWAIT_REVIEW','Human-controlled Tirion worktree required','handoff.json');
      if(!v.proposal)return 'AWAIT_REVIEW';
      step('VALIDATE_PROPOSAL','Check direct child revision and fixed documentation scope',sha);
      const diff=proposalScope(sha,v.proposal);
      requireThat(execFileSync('/usr/bin/git',['-c','core.fsmonitor=false','status','--porcelain','--untracked-files=normal'],gitOptions).trimEnd()==='');
      atomic(join(run,'proposal.diff'),diff);
      // Only a regular documentation file can differ, so test the identical trusted code at base.
      try{execFileSync(process.execPath,['--test'],{cwd:root,timeout:90000,stdio:'ignore'});}
      catch{step('REJECTED','Tests failed or timed out',v.proposal);return 'REJECTED';}
      step('TESTS_PASSED','Trusted base code suite passed; proposal changes documentation only',v.proposal);
      const result=await gate(v.proposal,'proposal');
      const state=result.decision==='pass'?'READY_FOR_REVIEW':'REQUEST_MORE_EVIDENCE';
      step(state,'Documentation-only proposal: '+result.decision,v.proposal,result.receiptId);return state;
    }catch{step('BLOCKED','Input, authentication, verification or validation unavailable; inspect privately',sha);return 'BLOCKED';}
  }finally{db.close();}
}
if(import.meta.main){try{const {values}=parseArgs({options:Object.fromEntries(['review','live','public-read','quality-revision','snapshot','proposal','input','split','out'].map(k=>[k,{type:['review','live','public-read'].includes(k)?'boolean':'string'}]))});const state=await review(values);console.log(state);if(['BLOCKED','REJECTED','REQUEST_MORE_EVIDENCE'].includes(state))process.exitCode=1;}catch{console.error('Engineering review unavailable.');process.exitCode=1;}}
