// Test-only protocol fixture. No inference and no network.
export function scriptedTriage(mode='pass') {
  const seen=[];
  return {id:'scripted-triage-test',supports:['text'],seen,async generate({agent,messages,toolChoice,temperature}){
    seen.push({role:agent.id,messages:structuredClone(messages),toolChoice,temperature});
    const output=messages.filter(m=>m.role==='tool').at(-1);
    if(output){
      if(mode==='extra-tool') return {content:'',toolCalls:[{id:'fixture-extra',name:'checked_replay',arguments:{}}]};
      const value=JSON.parse(output.content);
      if(mode==='altered' && agent.id==='investigator') value.delta=999;
      return {content:JSON.stringify(value)};
    }
    let name='checked_replay',args={};
    if(agent.id==='reviewer'){
      const handoff=JSON.parse(messages.filter(m=>m.role==='user').at(-1).content);
      name='check_references'; args={job:handoff.job,...handoff.receiptIds};
      if(mode==='wrong-id') args.verifier='unverified';
    }
    return {content:'',toolCalls:[{id:'fixture',name,arguments:args}]};
  }};
}
