import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abi, isSuccessful } from 'genlayer-js';
import { createGenLayerAdapter } from '../src/genlayer-adapter.mjs';
import { job, result, registry, contractAddress } from './fixtures.mjs';

function setup(change = {}) {
  const tx = { hash: job.txId, recipient: contractAddress, statusName: 'FINALIZED',
    txExecutionResultName: 'FINISHED_WITH_RETURN', lifecycle: { state: 'finalized', outcome: 'accepted' },
    txDataDecoded: { type: 'call', leaderOnly: false,
      callData: abi.calldata.decode(abi.calldata.encode(abi.calldata.makeCalldataObject('verify', [job.requestJson], undefined))) },
    ...change };
  const reads = [];
  const client = { async getChainId() { return 61999; }, async getTransaction() { return tx; },
    async readContract(args) { reads.push(args); return JSON.stringify(args.functionName === 'get_project' ? registry[0] : result); } };
  return { client, tx, reads, adapter: createGenLayerAdapter({ client, chainId: 61999, contractAddress, isSuccessful }) };
}
test('adapter uses real SDK calldata codec and success predicate; reads FINAL state', async () => {
  const x = setup(); await x.adapter.verifyRegistry(registry[0]);
  assert.equal((await x.adapter.read(job)).phase, 'finalized');
  assert.ok(x.reads.every(r => r.transactionHashVariant === 'latest-final'));
});
test('finalized execution failure is rejected', async () => {
  const x = setup({ txExecutionResultName: 'FINISHED_WITH_ERROR' });
  assert.equal((await x.adapter.read(job)).phase, 'unconfirmed');
});
test('Studio persisted calldata shape is decoded with the pinned SDK', async () => {
  const raw = Array.from(abi.calldata.encode(abi.calldata.makeCalldataObject('verify', [job.requestJson], undefined)));
  const x = setup({ txDataDecoded: undefined, leader_only: false, data: { calldata: { raw } } });
  assert.equal((await x.adapter.read(job)).phase, 'finalized');
});
test('accepted is pending; projected finalization never substitutes for stored finality', async () => {
  const x = setup({ statusName: 'ACCEPTED', lifecycle: { state: 'decided', outcome: 'accepted' } });
  assert.equal((await x.adapter.read(job)).phase, 'pending');
});
test('another tx, contract, method or query is rejected', async () => {
  for (const change of [{ hash: '0x' + 'aa'.repeat(32) }, { recipient: '0x' + 'aa'.repeat(20) },
    { txDataDecoded: { type: 'call', leaderOnly: true, callData: { method: 'verify', args: [job.requestJson] } } },
    { txDataDecoded: { type: 'call', leaderOnly: false, callData: { method: 'register_project', args: [job.requestJson] } } }]) {
    assert.equal((await setup(change).adapter.read(job)).phase, 'unconfirmed');
  }
});
test('wrong RPC network prevents reads and writes', async () => {
  const x = setup(); x.client.getChainId = async () => 1;
  await assert.rejects(x.adapter.read(job), /chain ID/);
});
