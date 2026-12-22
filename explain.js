import {policy} from './telemetry.js';

// Describe already-verified evidence. Do not rerank, round, or reinterpret the decision.
export function explainDecision(evidence, threshold) {
  if (!Array.isArray(evidence?.ranked) || !Array.isArray(evidence.stats)) return 'Decision details unavailable.';
  const [leader, runnerUp] = evidence.ranked;
  const shift = evidence.stats.find(row => row.service === leader)?.delta;
  const otherShift = evidence.stats.find(row => row.service === runnerUp)?.delta;
  const minimum = Number.isFinite(threshold) ? `the configured minimum (${threshold} CPU units)` : 'the configured minimum';
  switch (evidence.reason) {
    case 'largest qualifying CPU increase':
      if (!Number.isFinite(shift) || shift <= 0) break;
      return `The largest sample-qualified shift was +${shift} CPU units, meeting ${minimum}. ${Number.isFinite(otherShift) ? `The next-largest shift was ${otherShift} CPU units.` : 'No other service met the sample requirement.'}`;
    case 'tied largest increase':
      if (Number.isFinite(shift) && shift === otherShift) return `At least two sample-qualified services tied at +${shift} CPU units; there was no unique leader.`;
      break;
    case 'insufficient evidence':
      if (!leader) return `No service had at least ${policy.minimum} finite samples in both windows.`;
      if (!Number.isFinite(shift)) break;
      if (shift <= 0) return `The largest sample-qualified shift was ${shift} CPU units; an alert requires a positive increase.`;
      return `The largest sample-qualified shift was +${shift} CPU units, below ${minimum}.`;
  }
  return 'Decision details unavailable.';
}
