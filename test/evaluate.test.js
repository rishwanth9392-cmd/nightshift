import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluate} from '../evaluate.js';
const key='a'.repeat(64);
const item={id:'case-1',status:'completed',decision:'alert',service:'cart_cpu_cpu'};
const answer={id:'case-1',service:'cart_cpu'};
const score=(items,cases,queueKey=key)=>evaluate({key,items},{version:1,queueKey,cases});
test('score by ID, remove one suffix and preserve all-case denominators',()=>{
  const s=score([item,{...item,id:'case-2',service:null,decision:'abstain'},{id:'case-3',status:'failed'}],
    [{...answer,id:'case-3'},answer,{...answer,id:'case-2'}]);
  assert.deepEqual([s.hits,s.alerts,s.abstentions,s.failures],[1,1,1,1]);
  assert.equal(s.coverage.value,1/3);
  assert.equal(s.top1HitRate.value,1/3);
  assert.equal(s.alertPrecision.value,1);
  assert.equal(score([item],[{...answer,service:'Cart_cpu'}]).hits,0);
});
test('zero denominators are undefined',()=>{
  assert.equal(score([],[]).coverage.value,null);
  assert.equal(score([{id:item.id,status:'failed'}],[answer]).alertPrecision.value,null);
});
test('block crossed queues, missing cases and duplicate labels',()=>{
  assert.throws(()=>score([item],[answer],'b'.repeat(64)));
  assert.throws(()=>score([item],[]));
  assert.throws(()=>score([item,item],[answer,answer]));
  assert.throws(()=>score([item],[{...answer,id:'case-2'}]));
});
test('block unfinished and contradictory decisions',()=>{
  for(const patch of [{status:'pending'},{status:'failed'},{decision:'abstain'},{service:'cart'},{decision:'unclear'}])
    assert.throws(()=>score([{...item,...patch}],[answer]));
});
