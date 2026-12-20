import {lstatSync,realpathSync,readdirSync} from 'node:fs';
import {isAbsolute,join,parse,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const local=name=>fileURLToPath(new URL(name,import.meta.url));

export function outputDirectory(value) {
  const configured=process.env.NIGHTSHIFT_OUTPUT_ROOT ?? local('runs');
  if(!isAbsolute(configured) || typeof value!=='string' || !value.trim()) throw Error('invalid output root or directory');
  const base=realpathSync(configured), target=resolve(value);
  const prefix=[resolve(configured),base].find(root=>target.startsWith(root+sep));
  if(base===parse(base).root || !prefix) throw Error('output outside authorized root');
  // Walk only from the trusted root. Accept existing directory entries by name,
  // never follow a link; once a component is missing the suffix is new.
  let directory=base;
  const parts=target.slice(prefix.length+1).split(sep);
  for(const [index,name] of parts.entries()) {
    const entry=readdirSync(directory,{withFileTypes:true}).find(item=>item.name===name);
    if(!entry) return join(directory,...parts.slice(index));
    if(!entry.isDirectory()) throw Error('output outside authorized root');
    directory=join(directory,entry.name);
  }
  return directory;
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
