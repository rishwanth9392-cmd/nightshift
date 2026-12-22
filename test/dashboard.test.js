import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {dashboard} from '../dashboard.js';
test('standalone report suppresses private paths, scripts and unverified findings',t=>{
 const dir=mkdtempSync(join(tmpdir(),'dashboard-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const secret='/private/input/<script>alert(1)</script>';
 writeFileSync(join(dir,'progress.json'),JSON.stringify({items:[{id:'case-1',status:'completed',service:secret}],updated:secret}));
 writeFileSync(join(dir,'queue-events.jsonl'),JSON.stringify({action:'evidence-audit',receiptId:secret,time:secret}));
 const page=dashboard(dir);assert.ok(!page.includes('/private')&&!page.includes('<script'));assert.match(page,/No verified results/);assert.match(page,/No matching quality evidence/);
});
