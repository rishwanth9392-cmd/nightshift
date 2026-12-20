import {defineHarness} from '@future-agi/omega-sdk';
import {createHash,randomUUID} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,renameSync,rmSync} from 'node:fs';
import {outputDirectory} from './cli-paths.js';
import {atomic,withAttempt} from './output.js';
import {join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {number,policy} from './telemetry.js';
const root = fileURLToPath(new URL('.',import.meta.url));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const digest = file => hash(readFileSync(file));
export function sourceFingerprint(base=root) {
  return hash(JSON.stringify(['telemetry.js','investigate.js','verify.js','report.js','replay.js','output.js','package-lock.json'].map(name=>[name,digest(join(base,name))])));
}
function checkpoint(path,job) {
  if (!existsSync(path)) return {};
  try {
    const {data,checksum} = JSON.parse(readFileSync(path));
    if (data.job === job && checksum === hash(JSON.stringify(data))) return data.steps;
  } catch (error) { if (!(error instanceof SyntaxError || error instanceof TypeError)) throw error; }
  return {};
}
function valid(entry,file) {
  return typeof entry?.id === 'string' && entry.id.length > 0 && existsSync(file) && entry.hash === digest(file);
}
export function replay(options,afterInvestigation = ()=>{},onVerified = ()=>{}) {
  return withAttempt(resolve(options.out),ctx=>execute(options,afterInvestigation,onVerified,ctx));
}
export function replayIdentity(options) {
  const input = resolve(options.input);
  const split = number(String(options.split)), threshold = number(String(options['min-delta'] ?? 5));
  if (!Number.isSafeInteger(split) || threshold === null || threshold < 0) throw Error('invalid split or threshold');
  if (!input.endsWith('.csv')) throw Error('select a sanitized .csv file');
  const inputHash = digest(input);
  const commit = execFileSync('/usr/bin/git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
  const fingerprint=sourceFingerprint();
  const config = {inputHash,split,threshold,policy,commit,fingerprint};
  return {input,config,job:hash(JSON.stringify(config))};
}
async function execute(options,afterInvestigation,onVerified,{event,identify}) {
  const out=resolve(options.out);
  const {input,config,job}=replayIdentity(options);
  const {split,threshold,inputHash,commit,fingerprint}=config;
  identify(job);
  const dir = join(out,'jobs',job);
  mkdirSync(dir,{recursive:true,mode:0o700});
  const state = join(dir,'checkpoint.json'), handoff = join(dir,'handoff.json'), report = join(dir,'report.md');
  const steps = checkpoint(state,job);
  const save = () => {
    const data = {job,steps};
    atomic(state,JSON.stringify({data,checksum:hash(JSON.stringify(data))}));
  };
  const harness = await defineHarness({name:'nightshift-replay',rootDir:join(dir,'.omega')}).start();
  async function run(step,file,args) {
    const tmp = `${file}.${randomUUID()}.tmp`;
    let id;
    try {
      event('start',step);
      const {receipt} = await harness.runGovernedCommand({command:process.execPath,args:[join(root,step === 'verify' ? 'report.js' : 'investigate.js'),...args,tmp],label:step});
      id = receipt.id;
      if (receipt.status !== 'passed' || !id) throw Error(`${step} failed (${receipt.status}); see private Omega receipt`);
      if (digest(input) !== inputHash) throw Error('input changed during replay');
      const outputHash = digest(tmp);
      renameSync(tmp,file);
      steps[step] = {id,hash:outputHash};
      save(); event('completed',step,id);
    } catch (error) { event('failed',step,id); throw error; }
    finally { rmSync(tmp,{force:true}); }
  }
  try {
    if (!valid(steps.investigate,handoff)) {
      delete steps.investigate; delete steps.verify; save();
      await run('investigate',handoff,[input,String(split),String(threshold)]);
    } else event('reused','investigate',steps.investigate.id);
    await afterInvestigation(steps.investigate.id);
    if (!valid(steps.verify,report)) {
      delete steps.verify; save();
      await run('verify',report,[input,handoff,JSON.stringify(config)]);
    } else event('reused','verify',steps.verify.id);
    if (digest(input) !== inputHash) throw Error('input changed during replay');
    const {status,service,delta,reason} = JSON.parse(readFileSync(handoff));
    const result = {schemaVersion:1,status,service,delta,reason,receiptIds:{investigator:steps.investigate.id,verifier:steps.verify.id}};
    atomic(join(dir,'result.json'),JSON.stringify(result,null,2)+'\n');
    onVerified({commit,fingerprint,job,...result});
    return {result,report:readFileSync(report)};
  } finally { await harness.stop(); }
}
if (import.meta.main) {
  const options=Object.fromEntries(['input','out','split','min-delta'].map(k=>[k,{type:'string'}]));
  try {
    let values;
    try { ({values}=parseArgs({options})); }
    catch {
      // Only invalidate a destination when it is explicitly and unambiguously named.
      const {tokens}=parseArgs({options,strict:false,allowPositionals:true,tokens:true});
      const targets=tokens.filter(t=>t.kind==='option' && t.name==='out');
      if(targets.length===1 && targets[0].value && !targets[0].value.startsWith('-')) {
        await withAttempt(outputDirectory(targets[0].value),()=>{throw Error('invalid replay arguments');});
      }
      throw Error('invalid replay arguments');
    }
    console.log(JSON.stringify(await replay({...values,out:outputDirectory(values.out)})));
  } catch(e){
    const safe=['invalid replay arguments','invalid split or threshold','output busy','foreign output; select a fresh path','foreign ownership marker'];
    console.error(safe.includes(e.message)?e.message:'Replay failed; inspect the private output directory.'); process.exitCode=1;
  }
}
