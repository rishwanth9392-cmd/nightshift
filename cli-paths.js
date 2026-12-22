import {lstatSync,realpathSync,readdirSync} from 'node:fs';
import {isAbsolute,join,parse,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const local=name=>fileURLToPath(new URL(name,import.meta.url));

function authorizedFile(value,roots){
  if(typeof value!=='string' || !value.trim() || value.includes('\0')) throw Error('invalid input file');
  const target=resolve(value);
  for(const configured of roots){
    if(!isAbsolute(configured)) throw Error('invalid input root');
    const lexical=resolve(configured);
    if(lexical===parse(lexical).root) throw Error('invalid input root');
    const base=realpathSync(configured);
    if(base===parse(base).root) throw Error('invalid input root');
    const prefix=[lexical,base].find(dir=>target.startsWith(dir+sep));
    if(!prefix) continue;
    const canonical=realpathSync(target);
    if(!canonical.startsWith(base+sep) || canonical!==join(base,target.slice(prefix.length+1)) || !lstatSync(target).isFile()){
      throw Error('input outside authorized directory or not a regular file');
    }
    return canonical;
  }
  throw Error('input outside authorized directory');
}

export function replayInput(value){
  const configured=process.env.NIGHTSHIFT_INPUT_ROOT;
  const file=authorizedFile(value,configured===undefined?[local('fixtures')]:[local('fixtures'),configured]);
  if(!file.endsWith('.csv')) throw Error('select a sanitized .csv file');
  return file;
}

export function reviewSnapshot(value){
  const roots=[local('runs'),process.env.NIGHTSHIFT_OUTPUT_ROOT,process.env.NIGHTSHIFT_SNAPSHOT_ROOT];
  return authorizedFile(value,roots.filter(root=>root!==undefined));
}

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
