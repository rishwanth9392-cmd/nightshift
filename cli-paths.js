import {lstatSync,realpathSync} from 'node:fs';
import {basename,dirname,isAbsolute,join,parse,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const local=name=>fileURLToPath(new URL(name,import.meta.url));

// Resolve the existing prefix (including OS aliases such as /tmp on macOS).
// Only genuinely missing components can be appended; dangling links fail closed.
function canonicalTarget(path) {
  if(lstatSync(path,{throwIfNoEntry:false})) return realpathSync(path);
  return join(canonicalTarget(dirname(path)),basename(path));
}

export function outputDirectory(value) {
  const configured=process.env.NIGHTSHIFT_OUTPUT_ROOT ?? local('runs');
  if(!isAbsolute(configured) || typeof value!=='string' || !value.trim()) throw Error('invalid output root or directory');
  const base=realpathSync(configured), target=canonicalTarget(resolve(value));
  if(base===parse(base).root || !target.startsWith(base+sep)) throw Error('output outside authorized root');
  return target;
}

// A manifest grants access to the inputs it lists. Only select a manifest the
// operator authorized, never an arbitrary JSON file supplied by an agent.
export function authorizedManifest(value) {
  const choices=[local('fixtures/queue.json'),local('state/authorized-queue.json')];
  const privateManifest=process.env.NIGHTSHIFT_QUEUE_MANIFEST;
  if(privateManifest){
    if(!isAbsolute(privateManifest)) throw Error('invalid authorized manifest');
    choices.push(privateManifest);
  }
  for(const trusted of choices){
    if(resolve(value)===resolve(trusted) && lstatSync(trusted).isFile()) return realpathSync(trusted);
  }
  throw Error('unauthorized queue manifest');
}
