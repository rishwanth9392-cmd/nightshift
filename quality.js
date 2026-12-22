import {createHash} from 'node:crypto';
import {closeSync,constants,fstatSync,mkdirSync,openSync,readSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {defineHarness} from '@future-agi/omega-sdk';
import {outputDirectory,reviewSnapshot} from './cli-paths.js';

const self = fileURLToPath(import.meta.url);
const verificationFile = 'quality-snapshot.json';
const fullSha = s => typeof s==='string' && /^[0-9a-f]{40}$/i.test(s);
const invalid = () => { throw Error('Invalid review input'); };

export function decide(snapshot,sha) {
  if (!fullSha(sha)) invalid();
  const rows = snapshot?.check_runs;
  if (!Array.isArray(rows) || rows.length>100 || snapshot.total_count!==rows.length) return 'invalid-snapshot';
  if (rows.some(r=>typeof r?.name!=='string' || !fullSha(r.head_sha))) return 'invalid-snapshot';
  if (rows.some(r=>r.head_sha.toLowerCase()!==sha.toLowerCase())) return 'wrong-commit';
  const hits=rows.filter(r=>r.name==='SonarCloud Code Analysis');
  if (!hits.length) return 'missing';
  if (hits.length!==1) return 'ambiguous';
  const [run]=hits;
  if (run.app?.id!==12526 || run.app.slug!=='sonarqubecloud') return 'unexpected-publisher';
  if (run.status!=='completed') return 'incomplete';
  if (run.conclusion==='success') return 'pass';
  return run.conclusion==='failure' ? 'analysis-failed' : 'not-successful';
}
function inspect(path,sha) {
  const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  try {
    const stat=fstatSync(fd);
    if (!stat.isFile() || stat.size<1 || stat.size>4194304) invalid();
    const bytes=Buffer.alloc(stat.size);
    for (let n=0;n<bytes.length;) {
      const count=readSync(fd,bytes,n,bytes.length-n,null);
      if (!count) invalid();
      n+=count;
    }
    if (readSync(fd,Buffer.alloc(1),0,1,null)) invalid();
    const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
    return {bytes,digest:createHash('sha256').update(bytes).digest('hex'),decision:decide(data,sha)};
  } finally { closeSync(fd); }
}
export async function quality({snapshot,sha,out}) {
  if (!fullSha(sha)) invalid();
  sha=sha.toLowerCase();
  const input=reviewSnapshot(snapshot);
  const {bytes,digest,decision}=inspect(input,sha);
  const dir=outputDirectory(out);
  mkdirSync(dir,{mode:0o700});
  const harness=await defineHarness({name:'nightshift-quality',rootDir:join(dir,'.omega')}).start();
  try {
    const {receipt}=await harness.runGovernedCommand({command:process.execPath,
      args:[self,'--verify',sha,digest,decision],files:{[verificationFile]:bytes},label:'verify-quality-review'});
    if (receipt?.status!=='passed' || typeof receipt.id!=='string' || !/^[A-Za-z0-9_-]{1,128}$/.test(receipt.id)) invalid();
    if (inspect(input,sha).digest!==digest) invalid();
    return {schemaVersion:1,sha,decision,receiptId:receipt.id,
      handoff:decision==='analysis-failed' ? 'Tirion: inspect the failed SonarCloud analysis for commit '+sha+'. Propose a fix for human review only.' : null};
  } finally { await harness.stop(); }
}
if (import.meta.main) {
  try {
    const args=process.argv.slice(2);
    if (args[0]==='--verify') {
      if (args.length!==4 || !fullSha(args[1])) invalid();
      const result=inspect(verificationFile,args[1]);
      if (result.digest!==args[2] || result.decision!==args[3]) invalid();
    } else {
      const {values}=parseArgs({args,options:{snapshot:{type:'string'},sha:{type:'string'},out:{type:'string'}}});
      const summary=await quality(values);
      console.log(JSON.stringify(summary));
      if (summary.decision!=='pass') process.exitCode=1;
    }
  } catch { console.error('Quality review unavailable.'); process.exitCode=1; }
}
