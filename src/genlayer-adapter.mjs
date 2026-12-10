import { SCHEMA, canonical, validAddress, validTx } from './protocol.mjs';
import { abi } from 'genlayer-js';

/** SDK 2.2 adapter. Callers may inject an SDK client for tests; never accept it from HTTP. */
export function createGenLayerAdapter({ client, chainId, contractAddress, isSuccessful }) {
  if (!validAddress(contractAddress) || !Number.isSafeInteger(chainId) || typeof isSuccessful !== 'function') {
    throw new TypeError('Explicit deployment and SDK success predicate required');
  }
  const address = contractAddress.toLowerCase();
  async function assertNetwork() {
    const actual = await client.getChainId();
    if (actual !== chainId) throw new Error('RPC chain ID differs from configured deployment');
  }
  return {
    async verifyRegistry(project) {
      await assertNetwork();
      const raw = await client.readContract({ address, functionName: 'get_project',
        args: [project.id, project.version], transactionHashVariant: 'latest-final' });
      const registered = JSON.parse(raw);
      if (JSON.stringify(registered.sources.map(canonical)) !== JSON.stringify(project.sources.map(canonical)) ||
          JSON.stringify(registered.chains.map(canonical)) !== JSON.stringify(project.chains.map(canonical)) ||
          registered.id !== project.id || registered.version !== project.version) {
        throw new Error('Curated registry differs from finalized contract state');
      }
    },
    async submit(job, fees) {
      await assertNetwork();
      // There is deliberately no retry around writes. Persist an uncertain outcome.
      const txId = await client.writeContract({ address, functionName: 'verify',
        args: [job.requestJson], value: 0n, ...(fees ? { fees } : {}) });
      if (!validTx(txId)) throw new Error('Submission returned no canonical transaction ID');
      return txId;
    },
    async read(job) {
      await assertNetwork();
      if (!validTx(job.txId)) return { phase: 'unconfirmed' };
      const tx = await client.getTransaction({ hash: job.txId });
      if (!tx || !validAddress(tx.recipient) || tx.recipient.toLowerCase() !== address ||
          (tx.hash ?? tx.txId)?.toLowerCase() !== job.txId.toLowerCase()) return { phase: 'unconfirmed' };
      if (tx.lifecycle?.state !== 'finalized') {
        return { phase: tx.lifecycle?.state === 'canceled' ? 'unconfirmed' : 'pending' };
      }
      if (!isSuccessful(tx)) return { phase: 'unconfirmed' };
      // A tx to the right contract is not enough: bind its decoded method and exact query.
      let envelope = tx.txDataDecoded;
      // SDK 2.2 Studio returns decoded calldata bytes under data.calldata.raw.
      // The package's non-Studio decoder instead returns txDataDecoded.callData.
      if (!envelope && Array.isArray(tx.data?.calldata?.raw)) {
        const bytes = tx.data.calldata.raw;
        if (bytes.length > 5000 || bytes.some(x => !Number.isInteger(x) || x < 0 || x > 255)) {
          return { phase: 'unconfirmed' };
        }
        envelope = { type: 'call', leaderOnly: tx.leader_only,
          callData: abi.calldata.decode(Uint8Array.from(bytes)) };
      }
      const decoded = envelope?.callData instanceof Map ? Object.fromEntries(envelope.callData) : envelope?.callData;
      if (envelope?.type !== 'call' || envelope.leaderOnly !== false || decoded?.[''] !== 'verify' ||
          decoded.args?.length !== 1 || decoded.args[0] !== job.requestJson) {
        return { phase: 'unconfirmed' };
      }
      const raw = await client.readContract({ address, functionName: 'get_result',
        args: [job.requestId], transactionHashVariant: 'latest-final' });
      if (typeof raw !== 'string' || raw.length > 12000) return { phase: 'unconfirmed' };
      const result = JSON.parse(raw);
      if (result.schema !== SCHEMA || result.requestId !== job.requestId ||
          canonical(result.query ?? {}) !== canonical(job.request)) return { phase: 'unconfirmed' };
      return { phase: 'finalized', result };
    },
  };
}

export async function makeStudioAdapter({ contractAddress, account, endpoint = 'https://studio.genlayer.com/api', chainId = 61999 }) {
  if (endpoint !== 'https://studio.genlayer.com/api' || chainId !== 61999) {
    throw new Error('This release has a Studio adapter only; add a separately tested adapter for other deployments');
  }
  const { createClient, isSuccessful } = await import('genlayer-js');
  const { studionet } = await import('genlayer-js/chains');
  const chain = { ...studionet, rpcUrls: { ...studionet.rpcUrls,
    default: { ...studionet.rpcUrls.default, http: [endpoint] } } };
  const client = createClient({ chain, account, endpoint });
  return createGenLayerAdapter({ client, contractAddress, chainId, isSuccessful });
}
