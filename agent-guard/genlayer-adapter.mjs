// Opt-in Studio adapter. No deployed address or signer is supplied. Never use validator keys.
import {createHash} from 'node:crypto';
import {validate} from './web/rules.mjs';
const addr=v=>typeof v==='string'&&/^0x[0-9a-fA-F]{40}$/.test(v);
const txHash=v=>typeof v==='string'&&/^0x[0-9a-fA-F]{64}$/.test(v);
export function canonical(v){
  if(v===null||typeof v==='boolean'||typeof v==='number')return JSON.stringify(v);
  if(typeof v==='string')return JSON.stringify(v).replace(/[\u007f-\uffff]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
  if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';
  return '{'+Object.keys(v).sort().map(k=>canonical(k)+':'+canonical(v[k])).join(',')+'}';
}
const hash=v=>createHash('sha256').update(canonical(v)).digest('hex');
export function prepareObservation(policy,record){
  validate(policy,record);return {policy,record,policyHash:hash(policy),recordHash:hash(record),requestId:hash({policy,record}),recordJson:canonical(record)};
}
export function createStudioBridge({client,contractAddress,isSuccessful,decodeCalldata,writesEnabled=false}){
  if(!addr(contractAddress)||typeof isSuccessful!=='function'||typeof decodeCalldata!=='function')throw new Error('Explicit deployment and receipt decoder required');
  const address=contractAddress.toLowerCase();
  async function checkNetwork(){if(await client.getChainId()!==61999)throw new Error('Wrong network: Studio only');}
  async function checkPolicy(job){
    await checkNetwork();
    const raw=await client.readContract({address,functionName:'get_policy',args:[job.policy.agentId,job.policy.version],transactionHashVariant:'latest-final'});
    if(typeof raw!=='string'||canonical(JSON.parse(raw))!==canonical(job.policy))throw new Error('Finalized policy mismatch');
  }
  return {
    async submit(job,fees){
      if(!writesEnabled)throw new Error('Writes disabled');
      const expected=prepareObservation(job.policy,job.record);
      if(expected.requestId!==job.requestId||expected.recordJson!==job.recordJson)throw new Error('Invalid job');
      if(!fees||typeof fees!=='object')throw new Error('Explicit measured fee allocation required');
      await checkPolicy(expected);
      // No automatic retry: caller must persist an uncertain outcome and reconcile before retrying.
      const tx=await client.writeContract({address,functionName:'assess',args:[expected.recordJson],value:0n,fees});
      if(!txHash(tx))throw new Error('Ambiguous submission');return tx;
    },
    async read(job,txId){
      const expected=prepareObservation(job.policy,job.record);
      if(!txHash(txId)||expected.requestId!==job.requestId||expected.recordJson!==job.recordJson)return {phase:'unconfirmed'};
      await checkPolicy(expected);
      const tx=await client.getTransaction({hash:txId});
      if(!tx||!addr(tx.recipient)||tx.recipient.toLowerCase()!==address||(tx.hash??tx.txId)?.toLowerCase()!==txId.toLowerCase())return {phase:'unconfirmed'};
      if(tx.lifecycle?.state!=='finalized')return {phase:tx.lifecycle?.state==='canceled'?'unconfirmed':'pending'};
      if(!isSuccessful(tx))return {phase:'unconfirmed'};
      let envelope=tx.txDataDecoded;
      if(!envelope&&Array.isArray(tx.data?.calldata?.raw)){
        const bytes=tx.data.calldata.raw;
        if(bytes.length>12000||bytes.some(v=>!Number.isInteger(v)||v<0||v>255))return {phase:'unconfirmed'};
        envelope={type:'call',leaderOnly:tx.leader_only,callData:decodeCalldata(Uint8Array.from(bytes))};
      }
      const call=envelope?.callData instanceof Map?Object.fromEntries(envelope.callData):envelope?.callData;
      if(envelope?.type!=='call'||envelope.leaderOnly!==false||call?.['']!=='assess'||call.args?.length!==1||call.args[0]!==expected.recordJson)return {phase:'unconfirmed'};
      const raw=await client.readContract({address,functionName:'get_result',args:[expected.requestId],transactionHashVariant:'latest-final'});
      if(typeof raw!=='string'||raw.length>10000)return {phase:'unconfirmed'};
      let result;try{result=JSON.parse(raw)}catch{return {phase:'unconfirmed'};}
      if(result.schema!=='aifold-agent-guard/1'||result.requestId!==expected.requestId||result.policyHash!==expected.policyHash||result.recordHash!==expected.recordHash||result.evidenceScope!=='user_supplied_unverified'||result.agentId!==expected.record.agentId||result.version!==expected.record.version||result.observationId!==expected.record.observationId||!['reported_rule_violation','reported_consistency','reported_commitment_violation','insufficient_evidence'].includes(result.verdict))return {phase:'unconfirmed'};
      return {phase:'finalized',result};
    }
  };
}
export async function makeStudioBridge({account,contractAddress,writesEnabled=false}){
  // Install the parent repository's pinned SDK; no default account or automatic fees.
  const {createClient,isSuccessful,abi}=await import('genlayer-js');
  const {studionet}=await import('genlayer-js/chains');
  const client=createClient({chain:studionet,account,endpoint:'https://studio.genlayer.com/api'});
  return createStudioBridge({client,contractAddress,writesEnabled,isSuccessful,decodeCalldata:abi.calldata.decode});
}
