import { DISCLAIMER } from './protocol.mjs';
const escapeHtml = v => String(v).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

/** Return Telegram HTML; send through AIFOLD's existing bot, not a second bot. */
export function telegramCard(card) {
  const parts = ['<b>AIFOLD · Official-source check</b>', escapeHtml(card.label ?? 'Result unavailable')];
  if (card.query) parts.push(`Network ID: ${escapeHtml(card.query.targetChainId)}`,
    `<code>${escapeHtml(card.query.tokenAddress)}</code>`, `Queried site: <code>${escapeHtml(String(card.query.targetUrl).slice(0,200))}</code>`);
  if (card.observedAt) parts.push(`Transaction timestamp: ${escapeHtml(card.observedAt)}`);
  for (const ev of (card.evidence ?? []).slice(0, 2)) {
    parts.push(`\nSource: ${escapeHtml(String(ev.url).slice(0,200))}\n“${escapeHtml(String(ev.quote).slice(0,500))}”`);
  }
  parts.push('\n' + escapeHtml(DISCLAIMER));
  return parts.join('\n');
}
