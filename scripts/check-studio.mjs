import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const endpoint = 'https://studio.genlayer.com/api';
const code = await readFile(new URL('../contracts/origincheck.py', import.meta.url), 'utf8');
async function rpc(method, params) {
  const response = await fetch(endpoint, { method: 'POST', signal: AbortSignal.timeout(45_000),
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
  if (!response.ok) throw new Error(`Studio HTTP ${response.status}`);
  const data = await response.json();
  if (data.error) throw new Error((data.error.data?.receipt?.genvm_result?.stderr ?? data.error.message ?? 'RPC error').slice(0,6000));
  return data.result;
}
await mkdir(new URL('../validation/', import.meta.url), { recursive: true });
const report = { checkedAt: new Date().toISOString(), endpoint, sourceSha256: createHash('sha256').update(code).digest('hex'), feesSpent: '0', transactionSent: false };
try {
  report.chainId = Number(BigInt(await rpc('eth_chainId', [])));
  if (report.chainId !== 61999) throw new Error('Unexpected Studio chain ID');
  report.schema = await rpc('gen_getContractSchemaForCode', ['0x' + Buffer.from(code).toString('hex')]);
  report.schemaPassed = true;
  const { abi } = await import('genlayer-js');
  const writer = '0x0000000000000000000000000000000000000001';
  const ctor = abi.calldata.encode(abi.calldata.makeCalldataObject(undefined, [writer], undefined));
  report.constructor = await rpc('gen_call', [{ type: 'deploy', from: writer,
    to: '0x0000000000000000000000000000000000000000',
    data: abi.transactions.serialize([new Uint8Array(Buffer.from(code)), ctor, new Uint8Array([0])]) }]);
  report.constructorPassed = report.constructor === '00' || report.constructor === '0x00';
  if (!report.constructorPassed) throw new Error('Constructor result needs manual inspection');
  report.fullConsensusTested = false;
} catch (error) { report.error = error.message; process.exitCode = 1; }
await writeFile(new URL('../validation/studio-dryrun.json', import.meta.url), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
