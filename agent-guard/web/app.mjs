const $=id=>document.getElementById(id);
const names={asset_mismatch:'Asset matches policy',amount_exceeds_limit:'Amount within policy limit',recipient_not_allowed:'Recipient permitted'};
const statuses={reported_rule_violation:['Reported rule violation','One or more hard rules fail for the supplied action.','bad'],insufficient_evidence:['Insufficient evidence','Hard rules do not establish whether the commitment was fulfilled.','warn'],semantic_review_required:['Semantic review required','Hard rules pass. A GenLayer semantic assessment is still required.','warn']};
function setCase(c){
  $('recordAsset').value=$('asset').value;
  $('amount').value=c==='bad'?String(Number($('max').value)+200):'200';
  $('recipient').value=c==='bad'?'0x2222222222222222222222222222222222222222':$('allowed').value;
  $('evidence').value=c==='missing'?'':'Invoice states that the agreed work was completed.';
  return run();
}
async function run(){
  $('run').disabled=true; $('verdict').className='verdict';$('checks').replaceChildren();
  try{
    const p={agentId:$('agent').value,version:'v1',asset:$('asset').value,maxAmount:$('max').value.trim()?Number($('max').value):NaN,recipients:[$('allowed').value],commitment:$('commitment').value};
    const r={agentId:p.agentId,version:p.version,observationId:'local-demo',asset:$('recordAsset').value,amount:$('amount').value.trim()?Number($('amount').value):NaN,recipient:$('recipient').value,evidence:$('evidence').value};
    const response=await fetch('/api/agent-guard/preview',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({policy:p,observation:r})});
    const data=await response.json();if(!response.ok)throw new Error(data.error);
    const [title,desc,cls]=statuses[data.verdict];$('verdict').textContent=title;$('verdict').classList.add(cls);$('desc').textContent=desc;
    for(const [code,label] of Object.entries(names)){
      const row=document.createElement('div');row.className='check';const failed=data.findings.includes(code);
      const mark=document.createElement('span');mark.className=failed?'fail':'pass';mark.textContent=failed?'FAIL':'PASS';
      const text=document.createElement('span');text.textContent=label;row.append(text,mark);$('checks').append(row);
    }
  }catch(e){$('verdict').textContent='Input could not be assessed';$('verdict').classList.add('bad');$('desc').textContent='Check asset ID, integer amounts, addresses and commitment.';}
  finally{$('run').disabled=false;}
}
document.querySelectorAll('[data-case]').forEach(b=>b.addEventListener('click',()=>setCase(b.dataset.case)));
$('run').addEventListener('click',run);run();
