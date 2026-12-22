import {replay} from '../replay.js';
import {once} from 'node:events';
if(!process.connected) throw Error('fixture requires parent IPC');
const [options]=await once(process,'message');
await replay(options,async id=>{
  process.send(id);
  await new Promise(()=>setInterval(()=>{},60000));
});
