// Narrow RCAEval numeric CSV dialect; reject ambiguous structure rather than guessing.
export const policy = {version: 'rcaeval-cpu/1', seconds: 120, minimum: 60};
const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
export function number(cell) {
  const s = cell?.trim();
  return s && decimal.test(s) && Number.isFinite(Number(s)) ? Number(s) : null;
}
export function parse(text, split) {
  const lines = text.replace(/^\uFEFF/, '').trimEnd().split(/\r?\n/);
  const headers = lines.shift().split(',').map(x => x.trim());
  const time = headers.indexOf('time');
  const services = headers.filter(x => /^[A-Za-z0-9_.-]+_cpu$/.test(x));
  if (time < 0 || !services.length || new Set(headers).size !== headers.length) throw Error('invalid telemetry header');
  const indices = services.map(s => headers.indexOf(s));
  const rows = [], seen = new Set();
  let invalidTimes = 0, invalidValues = 0;
  for (const line of lines) {
    const cells = line.split(',');
    const t = number(cells[time]);
    if (t === null) { invalidTimes++; continue; }
    if (seen.has(t)) throw Error('duplicate timestamp');
    seen.add(t);
    if (cells.length > headers.length || line.includes('"')) throw Error('unsupported CSV structure');
    if (t < split - policy.seconds || t >= split + policy.seconds) continue;
    const values = indices.map(i => number(cells[i]));
    invalidValues += values.filter(v => v === null).length;
    rows.push({t, values});
  }
  return {services, rows, invalidTimes, invalidValues};
}
