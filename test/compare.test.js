import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {decisions,predict,compare} from '../compare.js';
const csv=(n,delta,noise=0)=>'time,a_cpu,b_cpu\n'+Array.from({length:n*2},(_,i)=>`${i<n?i:120+i-n},${i<n?(i%2?noise:-noise):5},${i<n?0:delta}`).join('\n');
test('adaptive minimum counts, inclusive MAD and separation boundaries',()=>{
  assert.match(decisions(csv(59,0),120).reason,/Insufficient samples/);
  assert.deepEqual(decisions(csv(60,4),120).services,['a_cpu','a_cpu','a_cpu',null]);
  assert.equal(decisions(csv(60,3.99),120).services[3],'a_cpu');
  assert.match(decisions(csv(60,0,2.5),120).reason,/variability/);
  assert.equal(decisions(csv(60,0,2.49),120).services[3],'a_cpu');
});
test('four versioned methods score the same cases; refuse crossed truth',t=>{
  assert.throws(()=>predict('fixtures/queue.json')); // deliberately repeats one recording at two thresholds
  const dir=mkdtempSync(join(tmpdir(),'compare-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const path=join(dir,'queue.json');writeFileSync(path,JSON.stringify({version:1,jobs:[120,121].map(split=>({input:resolve('fixtures/synthetic.csv'),split}))}));
  const batch=predict(path);const truth={version:1,partition:'development',queueKey:batch.key,cases:[{id:'case-1',service:'checkoutservice',application:'shop'},{id:'case-2',service:'other'}]};
  const report=compare(batch,truth);assert.equal(Object.keys(report.methods).length,4);assert.equal(report.methods['adaptive-mad/v1'].application.shop.total,1);assert.throws(()=>compare(batch,{...truth,queueKey:'x'}));
});
