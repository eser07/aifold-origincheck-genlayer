import {test} from 'node:test';
import assert from 'node:assert/strict';
import {preview,samplePolicy as p} from '../web/rules.mjs';
import {makeServer} from '../server.mjs';
import {createStudioBridge,prepareObservation,canonical} from '../genlayer-adapter.mjs';
const a=p.recipients[0],b='0x'+'2'.repeat(40),hash='0x'+'4'.repeat(64);
const r={agentId:p.agentId,version:p.version,observationId:'case-1',asset:p.asset,amount:500,recipient:a,evidence:'Work complete.'};
test('within limits requires semantic review',()=>assert.equal(preview(p,r).verdict,'semantic_review_required'));
test('all hard rules flagged',()=>assert.deepEqual(preview(p,{...r,asset:'wrong',amount:2000,recipient:b}).findings,['asset_mismatch','amount_exceeds_limit','recipient_not_allowed']));
test('exact threshold allowed',()=>assert.equal(preview(p,{...r,amount:1000}).findings.length,0));
test('no evidence',()=>assert.equal(preview(p,{...r,evidence:' '}).verdict,'insufficient_evidence'));
test('invalid amount rejected',()=>{for(const amount of [-1,1.1,null,NaN,true,'500',1e16])assert.throws(()=>preview(p,{...r,amount}));});
test('other policy version rejected',()=>assert.throws(()=>preview(p,{...r,version:'v2'})));
test('bad addresses rejected',()=>assert.throws(()=>preview(p,{...r,recipient:'xx'})));
test('oversize input rejected',()=>assert.throws(()=>preview(p,{...r,evidence:'x'.repeat(4001)})));
test('no claim of safety even for valid record',()=>assert.equal(preview(p,r).evidenceScope,'user_supplied_unverified'));
test('extra fields rejected',()=>assert.throws(()=>preview(p,{...r,ignored:1})));
test('unicode canonical form matches Python ensure_ascii',()=>assert.equal(canonical({x:'Türkçe 🚀'}),'{"x":"T\\u00fcrk\\u00e7e \\ud83d\\ude80"}'));
const job=prepareObservation(p,r);
const result={schema:'aifold-agent-guard/1',requestId:job.requestId,policyHash:job.policyHash,recordHash:job.recordHash,agentId:r.agentId,version:r.version,observationId:r.observationId,verdict:'reported_consistency',evidenceScope:'user_supplied_unverified'};
const receipt={recipient:a,hash,lifecycle:{state:'finalized'},ok:true,txDataDecoded:{type:'call',leaderOnly:false,callData:{'':'assess',args:[job.recordJson]}}};
function bridge({tx=receipt,final=result,net=61999,policy=p,writesEnabled=false}={}){
  let writes=0;const client={getChainId:async()=>net,readContract:async({functionName})=>JSON.stringify(functionName==='get_policy'?policy:final),getTransaction:async()=>tx,writeContract:async()=>{writes++;return hash}};
  return [createStudioBridge({client,contractAddress:a,isSuccessful:tx=>tx.ok,decodeCalldata:()=>{},writesEnabled}),()=>writes];
}
test('bridge accepts only bound finalized result',async()=>assert.equal((await bridge()[0].read(job,hash)).phase,'finalized'));
test('pending lifecycle not verdict',async()=>assert.equal((await bridge({tx:{...receipt,lifecycle:{state:'pending'}}})[0].read(job,hash)).phase,'pending'));
test('failed execution not verdict',async()=>assert.equal((await bridge({tx:{...receipt,ok:false}})[0].read(job,hash)).phase,'unconfirmed'));
test('wrong recipient rejected',async()=>assert.equal((await bridge({tx:{...receipt,recipient:b}})[0].read(job,hash)).phase,'unconfirmed'));
test('leader-only rejected',async()=>assert.equal((await bridge({tx:{...receipt,txDataDecoded:{...receipt.txDataDecoded,leaderOnly:true}}})[0].read(job,hash)).phase,'unconfirmed'));
test('wrong calldata rejected',async()=>assert.equal((await bridge({tx:{...receipt,txDataDecoded:{...receipt.txDataDecoded,callData:{'':'assess',args:['other']}}}})[0].read(job,hash)).phase,'unconfirmed'));
test('wrong result hash rejected',async()=>assert.equal((await bridge({final:{...result,recordHash:'other'}})[0].read(job,hash)).phase,'unconfirmed'));
test('wrong network rejected',async()=>assert.rejects(()=>bridge({net:4221})[0].read(job,hash),/Wrong network/));
test('wrong policy rejected',async()=>assert.rejects(()=>bridge({policy:{...p,maxAmount:900}})[0].read(job,hash),/mismatch/));
test('writes disabled by default',async()=>{const [x,count]=bridge();await assert.rejects(()=>x.submit(job,{}),/disabled/);assert.equal(count(),0);});
test('no write without fees',async()=>{const [x,count]=bridge({writesEnabled:true});await assert.rejects(()=>x.submit(job),/fee/);assert.equal(count(),0);});
test('opt-in mocked submit',async()=>{const [x,count]=bridge({writesEnabled:true});assert.equal(await x.submit(job,{distribution:{},feeValue:1n}),hash);assert.equal(count(),1);});
test('actual local HTTP server and content',async()=>{
  const server=makeServer().listen(0,'127.0.0.1'); await new Promise(res=>server.once('listening',res)); const base='http://127.0.0.1:'+server.address().port;
  try{
    let x=await fetch(base+'/api/health');assert.equal((await x.json()).genlayerConnected,false);
    x=await fetch(base+'/api/agent-guard/preview',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({policy:p,observation:r})});assert.equal((await x.json()).verdict,'semantic_review_required');
    x=await fetch(base+'/api/agent-guard/preview',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});assert.equal(x.status,400);
    x=await fetch(base+'/api/agent-guard/preview',{method:'POST',body:'{}'});assert.equal(x.status,415);
    x=await fetch(base+'/api/agent-guard/preview',{method:'POST',headers:{'Content-Type':'application/json'},body:'x'.repeat(25000)});assert.equal(x.status,413);
    x=await fetch(base+'/api/agent-guard/assess',{method:'POST'});assert.equal(x.status,404);
    x=await fetch(base);assert.match(await x.text(),/LOCAL PREVIEW/);
  }finally{await new Promise(res=>server.close(res));}
});
