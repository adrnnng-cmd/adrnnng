// No-JS snapshot for /movers/. Pure string work: the Pages middleware passes the
// HTML shell and the live KV document. The labelled demo file is never read.
//
// The shell keeps two slots (data-hkm-slot="updated" and "body"). When the live
// document is missing or not data_source "live", the middleware leaves the
// 「資料載入中…」 placeholder in place.

import {
  INDEX_VIEWS, NEWS_EMPTY_TEXT, SESSION_LABELS,
  esc, fmtHkd, fmtPct, fmtPoints, fmtSigned, impactOf, isNum, parseHktStamp, rankStocks, rankSummary, tone, arrow,
  usableNews, validateSnapshot,
} from '../../movers/lib.js';
import { KV_KEY, pickBinding } from './data/latest.js';

export { KV_KEY };

const VIEWS = new Set(['hsi', 'hk', 'hstech']);
const ROBOTS_META = '<meta name="robots" content="noindex, follow">';

const count = (v) => (isNum(v) ? String(Math.trunc(v)) : '0');

/** `?view=` is a variant. Anything other than hk / hstech still renders the Hang Seng snapshot. */
export function requestView(url) {
  let raw = null;
  try {
    raw = new URL(url).searchParams.get('view');
  } catch {
    raw = null;
  }
  const named = raw != null && raw !== '';
  return { view: VIEWS.has(raw) ? raw : 'hsi', noindex: named };
}

/**
 * The document /movers/data/latest would serve, except a demo fallback.
 * Only a validated data_source "live" document is returned.
 */
export async function readLiveSnapshot(env) {
  const binding = pickBinding(env);
  if (!binding) return { doc: null, reason: 'no-binding' };
  let text = null;
  try {
    text = await binding.kv.get(KV_KEY, { type: 'text', cacheTtl: 30 });
  } catch {
    return { doc: null, reason: 'kv-error' };
  }
  if (text == null) return { doc: null, reason: 'kv-empty' };
  let doc;
  try {
    doc = JSON.parse(text);
  } catch {
    return { doc: null, reason: 'kv-invalid' };
  }
  if (doc?.data_source !== 'live') return { doc: null, reason: 'not-live' };
  if (!validateSnapshot(doc).ok) return { doc: null, reason: 'kv-invalid' };
  return { doc, source: `kv:${binding.name}`, reason: null };
}

function fillSlot(html, slot, inner) {
  const open = new RegExp(`<(span|div)\\b(?=[^>]*\\bdata-hkm-slot="${slot}")[^>]*>`, 'i').exec(html);
  if (!open) return null;
  const tag = open[1].toLowerCase();
  const contentStart = open.index + open[0].length;
  const closeAt = matchingClose(html, tag, contentStart);
  if (closeAt < 0) return null;
  return html.slice(0, contentStart) + inner + html.slice(closeAt);
}

function matchingClose(html, tag, from) {
  const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi');
  re.lastIndex = from;
  let depth = 1;
  let match;
  while ((match = re.exec(html))) {
    if (match[1] === '/') {
      depth -= 1;
      if (depth === 0) return match.index;
    } else {
      depth += 1;
    }
  }
  return -1;
}

function embed(doc) {
  const json = JSON.stringify(doc)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
  return `<script type="application/json" id="hkm-snapshot">${json}</script>`;
}

function statusHtml(doc) {
  const session = String(doc.market_session ?? '');
  const label = SESSION_LABELS[session] || session;
  return `快照更新：<span class="num">${esc(doc.updated_at_hkt)}</span>（HKT） · 快照時段：<span data-market-session="${esc(session)}">${esc(label)}</span>`;
}

function breadthLine(breadth, label) {
  const b = breadth || {};
  return `<p class="hkm-breadth">${esc(label)}：上升 ${count(b.up)} 隻，下跌 ${count(b.down)} 隻，平盤 ${count(b.flat)} 隻</p>`;
}

function indexSummary(doc, view) {
  const meta = INDEX_VIEWS[view];
  const block = doc[view];
  if (!block) {
    return `<p class="hkm-empty"><b>${esc(meta.name)}的資料尚未提供</b>目前的快照不包含此指數。</p>`;
  }
  const idx = block.index || {};
  const toneCls = tone(idx.change_pct);
  const change = isNum(idx.change_pct)
    ? `<span class="${toneCls}">${arrow(idx.change_pct)} ${fmtSigned(idx.change)}（${fmtPct(idx.change_pct)}）</span>`
    : '<span class="flat">指數報價暫無資料</span>';
  return `<section class="hkm-stats" aria-label="${esc(meta.name)}概況" data-index-view="${esc(view)}" data-index-last="${isNum(idx.last) ? esc(idx.last) : ''}" data-index-change="${isNum(idx.change) ? esc(idx.change) : ''}" data-index-change-pct="${isNum(idx.change_pct) ? esc(idx.change_pct) : ''}">
      <div class="hkm-stat"><div class="k">${esc(meta.name)}</div><div class="v num ${toneCls}">${fmtPoints(idx.last)}</div><div class="s">${change}</div></div>
      <div class="hkm-stat"><div class="k">總成交額</div><div class="v num">${fmtHkd(block.turnover_hkd)}</div><div class="s">${esc(meta.members)}合計</div></div>
    </section>
    ${breadthLine(block.breadth, `${meta.short}成分股 升跌家數`)}`;
}

function hkSummary(doc) {
  const hk = doc.hk_market;
  return `<section class="hkm-stats" aria-label="港股全市場概況" data-index-view="hk">
      <div class="hkm-stat"><div class="k">合資格股票</div><div class="v num">${Number(hk.qualified_count).toLocaleString('en-US')}</div><div class="s">全市場 ${Number(hk.universe_count).toLocaleString('en-US')} 隻</div></div>
      <div class="hkm-stat"><div class="k">合資格成交額</div><div class="v num">${fmtHkd(hk.turnover_hkd)}</div><div class="s">合資格股票合計</div></div>
    </section>
    ${breadthLine(hk.breadth, '合資格股票 升跌家數')}`;
}

function sectorTable(doc) {
  const sectors = doc.macro_sectors;
  const rows = sectors.map((s) => `<tr><th scope="row">${esc(s.name)}</th><td class="num ${tone(s.change_pct)}">${fmtPct(s.change_pct)}</td><td class="num">上升 ${count(s.up)} 下跌 ${count(s.down)}</td></tr>`).join('');
  return `<section class="hkm-sectors" aria-labelledby="hkm-static-sectors-h">
    <div class="sh"><h2 id="hkm-static-sectors-h">大類板塊</h2><span class="aux">${sectors.length} 個 · 市值加權漲跌幅</span></div>
    <div class="table-wrap"><table class="hkm-table hkm-sector-table"><thead><tr><th>板塊</th><th class="r">漲跌幅</th><th class="r">升／跌</th></tr></thead><tbody>${rows}</tbody></table></div>
  </section>`;
}

function rowsFor(doc, view) {
  if (view === 'hk') return Array.isArray(doc.hk_market?.stocks) ? doc.hk_market.stocks : [];
  const rows = doc[view]?.constituents;
  return Array.isArray(rows) ? rows : [];
}

function boardList(dir, rows, universeLabel) {
  const ranked = rankStocks(rows, { dir, sort: 'change', limit: 10 });
  const sum = rankSummary(rows, { dir, universeLabel });
  const body = ranked.map((r) => `<tr>
      <td class="hkm-code num">${esc(r.code)}</td>
      <td class="hkm-name">${esc(r.name)}</td>
      <td class="hkm-chg num ${tone(r.change_pct)}">${fmtPct(r.change_pct)}</td>
      <td class="hkm-impact num">${fmtHkd(impactOf(r), { sign: true })}</td>
    </tr>`).join('');
  const table = ranked.length
    ? `<div class="table-wrap"><table class="hkm-table"><caption>${esc(sum.title)}</caption><thead><tr>
        <th>代碼</th><th>名稱</th><th class="r">漲跌幅</th><th class="r">近似影響度</th>
      </tr></thead><tbody>${body}</tbody></table></div>`
    : '';
  const reason = sum.reason ? `<p class="hkm-note" role="note">${esc(sum.reason)}</p>` : '';
  return `<section class="hkm-list" data-dir="${dir}"><h3 class="hkm-list-h is-${dir}">${esc(sum.title)}</h3>${reason}${table}</section>`;
}

function boards(doc, view, { heading = '升幅榜與跌幅榜', headingId = 'hkm-movers-h' } = {}) {
  const rows = rowsFor(doc, view);
  const universe = view === 'hk' ? '合資格股票' : (INDEX_VIEWS[view]?.members || '成分股');
  const note = `${universe} · 近似影響度＝漲跌幅 × 總市值，非官方指數貢獻點數`;
  return `<section class="hkm-movers" aria-labelledby="${esc(headingId)}">
    <div class="sh"><h2 id="${esc(headingId)}">${esc(heading)}</h2><span class="aux">${esc(note)}</span></div>
    ${boardList('up', rows, universe)}
    ${boardList('down', rows, universe)}
  </section>`;
}

function hstechCount(doc) {
  const rosterCount = doc?.hstech?.roster?.count;
  if (isNum(rosterCount) && rosterCount > 0) return Math.trunc(rosterCount);
  const members = doc?.hstech?.members;
  if (Array.isArray(members) && members.length) return members.length;
  const rows = doc?.hstech?.constituents;
  if (Array.isArray(rows) && rows.length) return rows.length;
  return null;
}

function applyHstechCount(html, doc) {
  const n = hstechCount(doc);
  if (!n) return html;
  return html.replace(
    /(<button\b[^>]*\bid="tab-hstech"[^>]*>[\s\S]*?<small>)[^<]*(<\/small>)/i,
    `$1${n} 隻成分股$2`,
  );
}

function newsWhen(doc) {
  return parseHktStamp(doc?.updated_at_hkt) ?? Date.now();
}

function newsLine(doc, row) {
  const item = usableNews(doc.news?.[row.code], newsWhen(doc));
  if (!item) {
    return `<li><b>${esc(row.code)} ${esc(row.name)}</b>：${esc(NEWS_EMPTY_TEXT)}</li>`;
  }
  const meta = [item.source, item.published_at_hkt].filter(Boolean).map(esc).join(' · ');
  return `<li><b>${esc(row.code)} ${esc(row.name)}</b>：${esc(item.title)}${meta ? ` · ${meta}` : ''}</li>`;
}

function hsiNews(doc) {
  const rows = rowsFor(doc, 'hsi');
  const movers = [
    ...rankStocks(rows, { dir: 'up', sort: 'change', limit: 10 }),
    ...rankStocks(rows, { dir: 'down', sort: 'change', limit: 10 }),
  ];
  const items = movers.map((row) => newsLine(doc, row)).join('');
  return `<section class="hkm-news-static" aria-labelledby="hkm-static-news-h">
    <div class="sh"><h2 id="hkm-static-news-h">恒指異動股相關新聞</h2><span class="aux">標題、來源與時間 · 近 3 日</span></div>
    <ul class="hkm-news-static-list">${items}</ul>
  </section>`;
}

function geoExtras(doc, view) {
  const parts = [];
  if (view !== 'hk') {
    parts.push(boards(doc, 'hk', { heading: '港股全市場升幅榜與跌幅榜', headingId: 'hkm-static-hk-h' }));
  }
  if (view !== 'hstech') {
    parts.push(boards(doc, 'hstech', { heading: '恒生科技指數升幅榜與跌幅榜', headingId: 'hkm-static-hstech-h' }));
  }
  parts.push(hsiNews(doc));
  return parts.join('\n    ');
}

function bodyHtml(doc, view) {
  const summary = view === 'hk' ? hkSummary(doc) : indexSummary(doc, view);
  return `<div data-hkm-snapshot="live">
    <p class="hkm-hint">以下數字來自這次收集的更新快照，不是即時串流。近似影響度＝漲跌幅 × 總市值，非官方指數貢獻點數。</p>
    ${summary}
    ${sectorTable(doc)}
    ${boards(doc, view)}
    ${geoExtras(doc, view)}
    ${embed(doc)}
  </div>`;
}

function selectTab(html, view) {
  return html.replace(/<button\b[^>]*\bdata-view="(hsi|hk|hstech)"[^>]*>/gi, (tag, id) => {
    const on = id === view ? 'true' : 'false';
    if (/aria-selected="/.test(tag)) return tag.replace(/aria-selected="[^"]*"/, `aria-selected="${on}"`);
    return tag.replace(/>$/, ` aria-selected="${on}">`);
  });
}

function applyRobots(html, noindex) {
  if (!noindex || /<meta\b[^>]*\bname="robots"/i.test(html)) return html;
  return html.replace(/<head\b[^>]*>/i, (open) => `${open}\n  ${ROBOTS_META}`);
}

/** Fill the shell. Returns null when a slot is missing, so the caller keeps the placeholder. */
export function renderMoversHtml(html, doc, { view = 'hsi', noindex = false } = {}) {
  if (typeof html !== 'string' || !doc) return null;
  const key = VIEWS.has(view) ? view : 'hsi';
  const updated = fillSlot(html, 'updated', statusHtml(doc));
  if (updated == null) return null;
  const withBody = fillSlot(updated, 'body', bodyHtml(doc, key));
  if (withBody == null) return null;
  return applyRobots(selectTab(applyHstechCount(withBody, doc), key), noindex);
}
