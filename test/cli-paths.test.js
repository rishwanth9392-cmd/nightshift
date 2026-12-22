import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,realpathSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {authorizedManifest,outputDirectory} from '../cli-paths.js';
import {writerDatabase} from '../output.js';

function fixture(t){
  const dir=mkdtempSync(join(tmpdir(),'ns-policy-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  return dir;
}
test('output authorization resolves existing ancestors before allowing a new descendant',t=>{
  const dir=fixture(t), base=join(dir,'selected'), sibling=join(dir,'selected-other');
  mkdirSync(base); mkdirSync(sibling);
  const old=process.env.NIGHTSHIFT_OUTPUT_ROOT;
  process.env.NIGHTSHIFT_OUTPUT_ROOT=base;
  t.after(()=>{if(old===undefined) delete process.env.NIGHTSHIFT_OUTPUT_ROOT; else process.env.NIGHTSHIFT_OUTPUT_ROOT=old;});
  assert.equal(outputDirectory(join(base,'new','run')),join(realpathSync(base),'new','run'));
  symlinkSync('missing',join(base,'dangling'));
  assert.throws(()=>outputDirectory(join(base,'dangling','new')),/outside authorized/);
  symlinkSync(sibling,join(base,'alias'));
  for(const path of [base,join(sibling,'run'),join(base,'alias','new')]) assert.throws(()=>outputDirectory(path),/outside authorized/);
});
test('queue selection requires an explicitly authorized manifest',t=>{
  const dir=fixture(t), file=join(dir,'queue.json'); writeFileSync(file,'{}');
  assert.throws(()=>authorizedManifest(file),/unauthorized/);
  assert.match(authorizedManifest('fixtures/queue.json'),/queue\.json$/);
});
test('writer rejects a linked SQLite sidecar before opening the database',t=>{
  const dir=fixture(t); symlinkSync('unused',join(dir,'writer.sqlite-journal'));
  assert.throws(()=>writerDatabase(dir),/foreign writer lock/);
});
