'use client';
import { useEffect, useRef, useState } from 'react';

type Project = { id: string; name: string; chains: { id: number; name: string }[] };
type Evidence = { sourceId: string; url: string; quote: string; quoteSha256: string };
type Card = { status: string; label: string; disclaimer: string; evidence: Evidence[];
  observedAt?: string; txId?: string; requestId?: string };
type Props = { endpoint?: string; enabled?: boolean };

/** Session auth is the host application's responsibility. No wallet connector is used. */
export function OriginCheck({ endpoint = '/api/origincheck', enabled = false }: Props) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProject] = useState('');
  const [chainId, setChain] = useState(0);
  const [token, setToken] = useState('');
  const [site, setSite] = useState('');
  const [social, setSocial] = useState('');
  const [card, setCard] = useState<Card | null>(null);
  const [jobId, setJob] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [pollEnded, setPollEnded] = useState(false);
  const alive = useRef(true);
  const submissionKey = useRef<string | null>(null);
  const project = projects.find(p => p.id === projectId);
  const locked = busy || !!jobId;

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    fetch(`${endpoint}?projects=1`, { credentials: 'same-origin', signal: controller.signal })
      .then(async r => { if (!r.ok) throw new Error(); return r.json(); })
      .then(data => setProjects(data.projects ?? []))
      .catch(() => { if (!controller.signal.aborted) setError('Sign in to AIFOLD to load registered projects.'); });
    return () => controller.abort();
  }, [enabled, endpoint]);
  useEffect(() => {
    if (!jobId || card?.status !== 'pending') return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>; let attempts = 0;
    async function poll() {
      try {
        const response = await fetch(`${endpoint}?jobId=${encodeURIComponent(jobId)}`,
          { credentials: 'same-origin', signal: controller.signal });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!controller.signal.aborted) setCard(data.card);
        if (data.card?.status !== 'pending') return;
      } catch { if (!controller.signal.aborted) setError('Could not refresh. Keep the observation ID and try again.'); }
      if (controller.signal.aborted) return;
      if (++attempts < 30) timer = setTimeout(poll, 6000);
      else setPollEnded(true);
    }
    timer = setTimeout(poll, 1000);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [jobId, card?.status, endpoint]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy || jobId) return;
    setBusy(true); setError(''); setPollEnded(false);
    submissionKey.current ??= crypto.randomUUID();
    try {
      const response = await fetch(endpoint, { method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': submissionKey.current },
        body: JSON.stringify({ projectId, targetChainId: chainId, tokenAddress: token,
          targetUrl: site, socialUrl: social }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error === 'quota_exceeded' ? 'Your check quota has been reached.' : 'Check unavailable. Review the fields or try again later.');
      if (alive.current) { setJob(data.jobId); setCard(data.card); }
    } catch (err) {
      if (alive.current) setError(err instanceof Error ? err.message : 'Check unavailable.');
      // Keep the SAME idempotency key on a transport retry; no duplicate paid write.
    } finally { if (alive.current) setBusy(false); }
  }

  if (!enabled) return null;
  return <section aria-labelledby="origincheck-title" className="aifold-origincheck">
    <h2 id="origincheck-title">Official-source check</h2>
    <p>Check whether a token address, network, website and social link match the project's published statements.</p>
    {!projects.length ? <p>No projects are registered for this feature yet.</p> :
      <form onSubmit={submit}>
        <label>Project<select required value={projectId} disabled={locked} onChange={e => {
          setProject(e.target.value); setChain(0); submissionKey.current = null;
        }}><option value="">Select a registered project</option>{projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label>Declared network<select required value={chainId || ''} disabled={locked} onChange={e => { setChain(Number(e.target.value)); submissionKey.current = null; }}>
          <option value="">Select a network</option>{project?.chains.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select></label>
        <label>Token address<input required value={token} disabled={locked} maxLength={42} autoCapitalize="none" spellCheck={false}
          pattern="0x[0-9a-fA-F]{40}" onChange={e => { setToken(e.target.value); submissionKey.current = null; }} /></label>
        <label>Website or campaign URL<input required type="url" value={site} disabled={locked} maxLength={1024}
          placeholder="https://project.org/claim" onChange={e => { setSite(e.target.value); submissionKey.current = null; }} /></label>
        <label>Social account URL (optional)<input type="url" value={social} disabled={locked} maxLength={1024}
          placeholder="https://x.com/project" onChange={e => { setSocial(e.target.value); submissionKey.current = null; }} /></label>
        <p>This observation records the token, network and submitted links publicly on GenLayer. Your AIFOLD or Telegram identity is not included.</p>
        <button type="submit" disabled={locked}>{busy ? 'Submitting…' : 'Check published claims'}</button>
      </form>}
    {error && <p role="alert">{error}</p>}
    {card && <article aria-live="polite" aria-busy={card.status === 'pending'}>
      <h3>{card.label}</h3>
      {card.observedAt && <p>Transaction timestamp: <time dateTime={card.observedAt}>{card.observedAt}</time></p>}
      {card.evidence.map(ev => <blockquote key={ev.sourceId}>
        <p>{ev.quote}</p><a href={ev.url} target="_blank" rel="noopener noreferrer">Reviewed source</a>
      </blockquote>)}
      <p>{card.disclaimer}</p>
      {jobId && <p>Observation ID: <code>{jobId}</code></p>}
      {card.txId && <p>Transaction: <code>{card.txId}</code></p>}
      {pollEnded && <p>The decision is still pending. Keep this observation ID; do not submit a duplicate check.</p>}
    </article>}
  </section>;
}
