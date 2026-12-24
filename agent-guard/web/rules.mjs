const addr = v => typeof v === 'string' && /^0x[0-9a-f]{40}$/.test(v);
const ident = v => typeof v === 'string' && /^[a-z0-9_-]{1,64}$/.test(v);
const amount = v => Number.isSafeInteger(v) && v >= 0 && v <= 1e15;
const keys = (o,k) => o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).sort().join('|') === k.sort().join('|');
export function validate(p,r) {
  if (!keys(p,['agentId','version','asset','maxAmount','recipients','commitment']) ||
      ![p.agentId,p.version,p.asset].every(ident) || !amount(p.maxAmount) ||
      !Array.isArray(p.recipients) || p.recipients.length < 1 || p.recipients.length > 10 ||
      !p.recipients.every(addr) || new Set(p.recipients).size !== p.recipients.length ||
      typeof p.commitment !== 'string' || !p.commitment.trim() || p.commitment.length > 1000) throw new Error('Invalid policy');
  if (!keys(r,['agentId','version','observationId','asset','amount','recipient','evidence']) ||
      ![r.agentId,r.version,r.observationId,r.asset].every(ident) ||
      r.agentId !== p.agentId || r.version !== p.version || !amount(r.amount) ||
      !addr(r.recipient) || typeof r.evidence !== 'string' || r.evidence.length > 4000) throw new Error('Invalid observation');
}
export function preview(p,r) {
  validate(p,r);
  const findings=[];
  if(r.asset!==p.asset) findings.push('asset_mismatch');
  if(r.amount>p.maxAmount) findings.push('amount_exceeds_limit');
  if(!p.recipients.includes(r.recipient)) findings.push('recipient_not_allowed');
  return {schema:'aifold-agent-guard/1', mode:'local_preview', evidenceScope:'user_supplied_unverified',
    verdict:findings.length?'reported_rule_violation':!r.evidence.trim()?'insufficient_evidence':'semantic_review_required',
    findings, semantic:{status:'not_run',quote:''}};
}
export const samplePolicy = {agentId:'demo-agent',version:'v1',asset:'demo-usdc-base',maxAmount:1000,
  recipients:['0x1111111111111111111111111111111111111111'], commitment:'Payments only for documented completed work.'};
