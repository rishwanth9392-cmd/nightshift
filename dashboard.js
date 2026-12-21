import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {intact,json,location} from './queue-evidence.js';
const escape=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const num=x=>Number.isFinite(x)?Number(x.toFixed(3)):'—';
const safe=(x,pattern)=>typeof x==='string'&&pattern.test(x)?escape(x):'—';
const stamp=x=>safe(x,/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
const receipt=x=>safe(x,/^[A-Za-z0-9_-]{1,128}$/);
const states=['INVESTIGATE','VERIFY','ABSTAIN','CHECK_QUALITY','REQUEST_MORE_EVIDENCE','PREPARE_HANDOFF','AWAIT_REVIEW','VALIDATE_PROPOSAL','READY_FOR_REVIEW','BLOCKED','NO_ACTION','QUALITY_RESULT','TESTS_PASSED','REJECTED'];
const actions=['session-start','session-end','session-failed','evidence-audit','skipped','job-start','completed','failed'];
function comparisons(path){
  if(!path)return 'No separately scored comparison supplied.';
  const data=json(path);if(!['development','historical','held-out'].includes(data.partition))throw Error('Invalid benchmark');
  const rows=['post-median/v1','delta/v1','rcaeval-cpu/1','adaptive-mad/v1'].map(id=>{const s=data.methods[id].total;
    if(![s.total,s.hits,s.alerts,s.failures,s.abstentions].every(n=>Number.isSafeInteger(n)&&n>=0)||s.hits>s.alerts||s.total!==s.alerts+s.failures+s.abstentions)throw Error('Invalid score');
    const percent=(a,b)=>b?(100*a/b).toFixed(2)+'%':'—';return `<tr><td>${id}</td><td>${s.total}</td><td>${percent(s.alerts,s.total)}</td><td>${percent(s.hits,s.alerts)}</td><td>${percent(s.hits,s.total)}</td></tr>`;});
  return `<p>Supplied cohort: ${data.partition}</p><table><tr><th>Method</th><th>Cases</th><th>Coverage</th><th>Precision</th><th>Overall</th></tr>${rows.join('')}</table>`;
}
function attention(w){
  const last=w?.transitions.at(-1)?.state;
  return ({NO_ACTION:'The checked revision passed; no Tirion task was generated.',AWAIT_REVIEW:'Review the pending task privately before deciding whether to dispatch.',READY_FOR_REVIEW:'Checks recorded; human review is still required. Nothing was approved or merged.',REJECTED:'Proposal validation failed; keep it out of release.',BLOCKED:'Engineering review blocked; resolve the evidence gap before retrying.',REQUEST_MORE_EVIDENCE:'Quality evidence is incomplete or offline; do not advance the proposal.'})[last]??'No completed handoff or human approval is recorded.';
}
export function dashboard(dir,workflow,benchmark){
  const state=json(join(dir,'progress.json')),events=readFileSync(join(dir,'queue-events.jsonl'),'utf8').trim().split('\n').filter(Boolean).map(line=>JSON.parse(line));
  const cards=[],alerts=[],counts={total:state.items.length,completed:0,alerts:0,abstentions:0,failed:0,gaps:0};
  for(const [i,x] of state.items.entries()){
    if(x.id!==`case-${i+1}`)throw Error('Invalid case identity');
    if(x.status==='failed'){counts.failed++;continue;}
    if(x.status!=='completed'||!intact(dir,x)){counts.gaps++;continue;}
    const path=join(dir,location(x)),result=json(join(path,'result.json')),e=json(join(path,'handoff.json'));
    if(!['alert','abstain'].includes(result.status)||result.status!==x.decision||result.service!==x.service)throw Error('Inconsistent result');
    counts.completed++;counts[result.status==='alert'?'alerts':'abstentions']++;
    if(result.status==='alert'&&Number.isFinite(result.delta))alerts.push({id:x.id,service:safe(result.service,/^[\w.-]{1,100}_cpu$/),delta:result.delta});
    const explanation=['insufficient evidence','tied largest increase','largest qualifying CPU increase'].includes(e.reason)?e.reason:'Evidence not classified';
    cards.push(`<details><summary>${x.id} · ${result.status==='alert'?safe(result.service,/^[\w.-]{1,100}_cpu$/):'Abstained'}</summary><p>${explanation}. Medians in input units.</p><table><tr><th>Candidate</th><th>Before</th><th>After</th><th>Change</th></tr>${e.stats.map(s=>`<tr><td>${safe(s.service,/^[\w.-]{1,100}_cpu$/)}</td><td>${num(s.before)}</td><td>${num(s.after)}</td><td>${num(s.delta)}</td></tr>`).join('')}</table><p>Investigator receipt: <code>${receipt(result.receiptIds.investigator)}</code><br>Verifier receipt: <code>${receipt(result.receiptIds.verifier)}</code></p></details>`);
  }
  const w=workflow?json(workflow):null;
  if(w && (!state.items.some(x=>x.status==='completed' && intact(dir,x) && w.transitions?.every(t=>t.job===x.job))||!w.transitions.length||!w.transitions.every(t=>states.includes(t.state))))throw Error('Unrelated workflow');
  const recovered=events.filter(e=>e.action==='session-start'&&e.interrupted===true).length;
  const skipped=events.filter(e=>e.action==='skipped').length;
  const qualitySource=({public:'Live public GitHub check',authenticated:'Live authenticated GitHub check',offline:'Offline snapshot'})[w?.source]??'Source not recorded';
  const timeline=events.filter(e=>actions.includes(e.action)).map(e=>`<li>${stamp(e.time)} · ${e.action} ${safe(e.id,/^case-\d+$/)} ${e.action==='evidence-audit'?receipt(e.receiptId):''}</li>`).join('');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline'"><title>NightShift | Morning report</title><style>*{box-sizing:border-box}body{margin:auto;max-width:980px;padding:clamp(16px,4vw,48px);background:#f2f6f7;color:#172c36;font:16px/1.55 system-ui}header,section{padding:1.3rem;margin-bottom:1rem;border-radius:12px;background:white;border:1px solid #d4dfe2}header{background:#183441;color:white}h1,h2,p{margin:.4em 0}small{letter-spacing:.12em}aside{display:grid;grid-template-columns:repeat(auto-fit,minmax(100px,1fr));gap:.7rem}aside div{background:#254b59;padding:.65em;border-radius:8px}b{display:block;font-size:1.5em}summary{cursor:pointer;font-weight:650;padding:.5rem}table{border-collapse:collapse;width:100%;text-align:left}td,th{border-bottom:1px solid #ddd;padding:.25em}code,td,li{overflow-wrap:anywhere}ul{padding-left:1.3rem}</style><header><small>NIGHTSHIFT / OPERATIONS</small><h1>Morning report</h1><p>Session: ${num(state.elapsedSeconds)} s · Processing: ${num(state.processingSeconds)} s · Waiting: ${num(state.waitingSeconds)} s</p><p>Last checkpoint: ${stamp(state.updated)}</p><aside>${Object.entries(counts).map(([k,v])=>`<div><b>${v}</b>${k}</div>`).join('')}</aside></header><section><h2>Human attention required</h2><p>${counts.failed||counts.gaps?'Resolve failed or incomplete evidence before relying on this queue.':'Completed cases have matching artifact hashes.'} Correlate alerts with latency and traffic. For abstentions check sampling, delay and packet loss; CPU is not a diagnosis.</p><p>${attention(w)}</p>${alerts.length?`<ul>${alerts.sort((a,b)=>b.delta-a.delta).slice(0,3).map(a=>`<li>${a.id} · ${a.service} · +${num(a.delta)} CPU input units</li>`).join('')}</ul>`:''}</section><section><h2>Investigation details</h2>${cards.join('')||'No verified results.'}</section><section><h2>Quality and engineering review</h2>${w?`<p>${qualitySource} · checked revision <code>${safe(w.sha,/^[0-9a-f]{40}$/)}</code></p><p>${w.head&&w.sha!==w.head?'Quality target differs from the local replay revision. No local gate implied.':''}</p><p>No human approval is established by this report.</p><ul>${w.transitions.map(t=>`<li>${stamp(t.time)} · ${t.state} · ${['pass','missing','incomplete','wrong-commit','analysis-failed','ambiguous','unexpected-publisher','not-successful','invalid-snapshot'].includes(t.reason)?escape(t.reason):''} ${receipt(t.receipt)} ${safe(t.evidence,/^[0-9a-f]{40}$/)}</li>`).join('')}</ul>State is not proof of a passing release gate.`:'No matching quality evidence supplied. No proposal is cleared for publication.'}</section><section><h2>Benchmark · historical, separate from this queue</h2><p>December 21 · 270 RE2 cases on 6589d4d. Threshold method: 178 correct, 1 incorrect, 91 abstentions, 0 failures. Coverage 66.30%; alert precision 99.44%; all-case match 65.93%.</p><p>Largest increase: 197/270. Highest post median: 142/270. All 45 delay cases abstained; the sole loss alert was incorrect. Historical results do not validate a new method.</p>${comparisons(benchmark)}</section><section><h2>Reliability and activity</h2><p>${counts.completed} case artifact sets checked against recorded hashes. This detects corruption, not hostile rewrites. ${recovered} interrupted-session restart(s); ${skipped} completed-job skip(s).</p><details><summary>Queue timeline (${events.length} recorded events)</summary><ul>${timeline}</ul></details></section></html>`;
}
if(import.meta.main){try{const [dir,workflow,benchmark,...rest]=process.argv.slice(2);if(rest.length)throw Error();console.log(dashboard(dir,workflow==='-'?null:workflow,benchmark));}catch{console.error('Dashboard evidence unavailable.');process.exitCode=1;}}
