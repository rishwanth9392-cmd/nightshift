import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {investigate} from '../investigate.js';
import {check} from '../verify.js';
import {explainDecision} from '../explain.js';

const csv=readFileSync(new URL('../fixtures/synthetic.csv',import.meta.url),'utf8');
function explanation(text, threshold) {
  const evidence=investigate(text,120,threshold);
  check(text,120,threshold,evidence);
  return explainDecision(evidence,threshold);
}
test('explain an alert and each abstention without changing the independent verdict',()=>{
  assert.match(explanation(csv,5),/\+7\.125 CPU units, meeting the configured minimum \(5 CPU units\).*next-largest shift was 2 CPU units/);
  assert.match(explanation(csv,8),/\+7\.125 CPU units, below the configured minimum \(8 CPU units\)/);
  assert.match(explanation(csv.replaceAll('17.125,6','17,11'),5),/tied at \+7 CPU units/);
  assert.match(explanation(csv.replaceAll('17.125,6','9,4'),5),/shift was 0 CPU units; an alert requires a positive increase/);
  assert.match(explanation(csv.split('\n').slice(0,61).join('\n'),5),/No service had at least 60 finite samples in both windows/);
});
