import {agent,createOmega,createOllamaChatProvider,defineTeam,tool} from '@future-agi/omega-core';
import {isDeepStrictEqual,parseArgs} from 'node:util';
import {outputDirectory} from './cli-paths.js';
import {replay} from './replay.js';

// No ambient provider selection, auth, redirects, remote hostname or default model.
export function localModel(name) {
  if (!name) throw Error('No local model configured; use --local-model or run replay instead.');
  if (!/^[\w.-]+(:[\w.-]+)?$/.test(name) || /cloud/i.test(name)) throw Error('Expected a locally installed model name');
  const baseUrl='http://127.0.0.1:11434';
  return createOllamaChatProvider({id:'local-triage',model:name,baseUrl,totalTimeoutMs:90000,
    fetch:(url,opts)=>{
      if(String(url)!==`${baseUrl}/api/chat`) throw Error('nonlocal model route refused');
      return fetch(url,{...opts,redirect:'error'});
    }});
}
function requireMatch(value,expected) {
  if (!expected || !isDeepStrictEqual(value,expected)) throw Error('unverified agent claim');
}
const nextCheck=status=>status==='alert'?'Compare request volume and latency across the same two windows.':'Abstain; check sampling coverage and collect another window.';
const phases=['investigator tool call','investigator handoff','reviewer reference check','reviewer output','workflow completion'];
class TriageIncomplete extends Error {}
export async function triage(options,model,onVerified=()=>{}) {
  if (!model) throw Error('No local model configured');
  let fact,review,stage=0;
  const collect=tool({name:'checked_replay',description:'Run the preselected local replay; takes no arguments.',inputSchema:{},
    execute:async()=>{
      try {
        let evidence;
        await replay(options,undefined,e=>{evidence=e;});
        fact=evidence; return fact;
      } catch {throw Error('Checked replay failed; inspect local attempt.');}
    }});
  const references=tool({name:'check_references',description:'Check job and both receipt IDs from the handoff.',inputSchema:Object.fromEntries(['job','investigator','verifier'].map(k=>[k,{type:'string'}])),
    execute:({callId: _transportId,...args})=>{
      requireMatch(args,{job:fact.job,...fact.receiptIds});
      review={finding:fact,nextCheck:nextCheck(fact.status)}; return review;
    }});
  const instructions=[
    'Call checked_replay once with {}. After the tool responds, return its exact JSON object without Markdown or other text. Never infer a cause or change a value.',
    'Read the JSON handoff. Call check_references with job, investigator and verifier from its evidence. After the tool responds, return its exact JSON object without Markdown or other text.'
  ];
  const roles=['investigator','reviewer'];
  const agents=roles.map((id,i)=>agent({id,name:id,model:model.id,temperature:0,instructions:instructions[i],tools:[[collect],[references]][i]}));
  // Validate at the provider boundary, BEFORE previous-agent text becomes reviewer input.
  // Only four shapes can cross it: two fixed tool calls and two exact evidence objects.
  const bounded={id:model.id,supports:['text'],generate:async request=>{
    if(stage>=4 || request.agent.id!==roles[Math.floor(stage/2)]) throw Error('unexpected triage turn');
    // Once a role has used its tool, it may only return the checked object.
    const r=await model.generate(stage%2===1?{...request,toolChoice:'none'}:request);
    if(r.decline || r.truncation || r.handoff) throw Error('incomplete triage turn');
    if(stage===0 || stage===2){
      const expected=stage===0?{}:{job:fact.job,...fact.receiptIds};
      const name=stage===0?'checked_replay':'check_references';
      const calls=r.toolCalls;
      if(calls?.length!==1 || calls[0].name!==name) throw Error('required evidence tool missing');
      requireMatch(calls[0].arguments,expected);
      stage++; return {content:'',toolCalls:[{id:`call${stage}`,name,arguments:expected}]};
    }
    if(r.toolCalls?.length) throw Error('unexpected tool call');
    const expected=stage===1?fact:review;
    requireMatch(JSON.parse(r.content),expected);
    stage++; return {content:JSON.stringify(expected)};
  }};
  const app=createOmega({agents,providers:[bounded]});
  const team=defineTeam({name:'CPU symptom triage',agents,handoff:'previous'});
  const run=await app.runWorkflow(team,'Review the preselected CPU replay.');
  if(stage!==4 || !review || run.status!=='succeeded') throw new TriageIncomplete(phases[stage]);
  onVerified({id:run.id,startedAt:run.startedAt,endedAt:run.endedAt});
  return review;
}
if(import.meta.main){
  try {
    const {values}=parseArgs({options:Object.fromEntries(['input','split','out','min-delta','local-model'].map(k=>[k,{type:'string'}]))});
    const model=localModel(values['local-model']);
    let workflow;
    const r=await triage({...values,out:outputDirectory(values.out)},model,evidence=>{workflow=evidence;});
    const {status,service,delta,reason,commit,fingerprint,job,receiptIds}=r.finding;
    console.log(['# Morning triage',`Local Ollama model: ${values['local-model']}. Omega workflow: ${workflow.id} (${workflow.startedAt}–${workflow.endedAt}).`,
      'Verified handoff: investigator replay → checked finding → reviewer receipt check → checked decision.',
      `${status}: ${service ? `${service} +${delta} CPU units` : reason}.`,r.nextCheck,
      `Evidence: job ${job}; receipts ${receiptIds.investigator}, ${receiptIds.verifier}.`,
      `Repository: ${commit}; analysis fingerprint: ${fingerprint}.`].join('\n\n'));
  } catch(e){
    if(e instanceof TriageIncomplete) console.error(`Triage failed at ${e.message}; no verified agent report.`);
    else console.error(e.message.startsWith('No local model')?e.message:'Triage failed; no verified agent report.');
    process.exitCode=1;
  }
}
