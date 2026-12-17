import {replay} from '../replay.js';
await replay(JSON.parse(process.argv[2]),async id=>{
  process.send(id);
  await new Promise(()=>setInterval(()=>{},60000));
});
