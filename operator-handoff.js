// Operator entry point only. Omega never invokes this module. No shell or agent-selected commands.
import {execFileSync,spawnSync} from 'node:child_process';
import {realpathSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createInterface} from 'node:readline/promises';
import {isDeepStrictEqual} from 'node:util';
import {capture,handoff} from './engineering.js';
import {decide} from './quality.js';
import {json} from './queue-evidence.js';
import {outputDirectory} from './cli-paths.js';
const root=realpathSync(fileURLToPath(new URL('.',import.meta.url)));
const check=x=>{if(!x)throw Error('Operator handoff blocked');};
const git=(cwd,...args)=>execFileSync('/usr/bin/git',args,{cwd,encoding:'utf8',stdio:['ignore','pipe','ignore'],timeout:5000}).trim();
export function boundedTask(task,workflow){
  const sha=workflow.sha,expected=handoff('analysis-failed',true,sha);
  check(expected && workflow.repository===expected.repository && workflow.transitions.at(-1)?.state==='AWAIT_REVIEW' && workflow.transitions.some(t=>t.state==='PREPARE_HANDOFF'&&t.evidence===sha&&t.receipt));
  check(isDeepStrictEqual(task,expected));return expected;
}
async function main(){
  const [flag,path,...extra]=process.argv.slice(2);check(flag==='--operator-review' && path && !extra.length && process.stdin.isTTY && process.stdout.isTTY);
  const dir=outputDirectory(path),task=boundedTask(json(join(dir,'handoff.json')),json(join(dir,'workflow.json'))),cwd=realpathSync(process.cwd());
  check(cwd!==root && realpathSync(git(cwd,'rev-parse','--show-toplevel'))===cwd && git(cwd,'rev-parse','--path-format=absolute','--git-common-dir')===git(root,'rev-parse','--path-format=absolute','--git-common-dir'));
  check(git(cwd,'branch','--show-current').startsWith('review/') && git(cwd,'rev-parse','HEAD')===task.revision && git(cwd,'status','--porcelain')==='');
  check(decide(await capture(task.revision,process.env.GH_TOKEN),task.revision)==='analysis-failed');
  const rl=createInterface({input:process.stdin,output:process.stdout});try{check(await rl.question('Use the already approved no-cost Tirion provider for one tool-free draft? Type DRAFT: ')==='DRAFT');}finally{rl.close();}
  // Consume the attempt before starting; an interrupted or failed execution cannot retry silently.
  writeFileSync(join(dir,'dispatch-attempt.json'),JSON.stringify({started:new Date().toISOString(),revision:task.revision}),{flag:'wx',mode:0o600});
  const [binary,...args]=task.operatorArgv,env={...process.env};delete env.GH_TOKEN;delete env.GITHUB_TOKEN;
  const result=spawnSync(binary,args,{cwd,env,stdio:['ignore','pipe','ignore'],timeout:65000,maxBuffer:65536,killSignal:'SIGKILL'});
  check(!result.error && result.status===0 && result.stdout.length>0);
  writeFileSync(resolve(dir,'unverified-draft.txt'),result.stdout,{flag:'wx',mode:0o600});
  console.log('Unverified private draft saved. Inspect before applying any change.');
}
if(import.meta.main)main().catch(()=>{console.error('Handoff blocked or unavailable. No proposal approved.');process.exitCode=1;});
