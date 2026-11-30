// Request-time HTML for /movers/, /movers/ and /movers/index.html.
//
// scripts/hk_movers_sync.py writes hk-movers:latest.json about every 5 to 6
// minutes. /movers/data/latest reads that key. This middleware reads the same
// key and fills the static shell before the response, so a client that does
// not run JavaScript still receives the latest live snapshot. The edge cache
// is 60 seconds, inside that cadence. A rebuild of the site is not required.
//
// A document whose data_source is not "live" is never written into this HTML.
// ?view= renders that board when it is hk or hstech, and always sends
// noindex so the variant is not a second indexable URL. The canonical
// link in the shell stays https://news-chart.com/movers/.

import { readLiveSnapshot, renderMoversHtml, requestView } from './snapshot-html.js';

export const DOCUMENT_PATHS = new Set(['/movers', '/movers/', '/movers/index.html']);

const LIVE_CACHE = 'public, max-age=60, s-maxage=60, must-revalidate';
const MISS_CACHE = 'public, max-age=30, must-revalidate';

export function isDocumentRequest(url, method) {
  if (method !== 'GET' && method !== 'HEAD') return false;
  try {
    return DOCUMENT_PATHS.has(new URL(url).pathname);
  } catch {
    return false;
  }
}

function pageHeaders({ live, noindex, reason, source }) {
  const headers = new Headers();
  headers.set('Content-Type', 'text/html; charset=utf-8');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Cache-Control', live ? LIVE_CACHE : MISS_CACHE);
  headers.set('X-HK-Movers-Snapshot', live ? 'live' : 'unavailable');
  if (source) headers.set('X-HK-Movers-Source', source);
  if (reason) headers.set('X-HK-Movers-Reason', reason);
  if (noindex) headers.set('X-Robots-Tag', 'noindex, follow');
  return headers;
}

export async function onRequest(context) {
  const { request } = context;
  if (!isDocumentRequest(request.url, request.method)) return context.next();

  const asset = await context.next();
  const type = asset.headers.get('content-type') || '';
  if (!asset.ok || !type.includes('text/html')) return asset;

  const shell = await asset.text();
  const { view, noindex } = requestView(request.url);
  const live = await readLiveSnapshot(context.env);
  const rendered = live.doc ? renderMoversHtml(shell, live.doc, { view, noindex }) : null;
  const headers = pageHeaders({
    live: Boolean(rendered),
    noindex: Boolean(rendered && noindex),
    reason: rendered ? null : (live.reason || 'template'),
    source: rendered ? live.source : null,
  });
  const body = rendered || shell;
  return new Response(request.method === 'HEAD' ? null : body, { status: asset.status, headers });
}
