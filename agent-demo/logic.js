// Pure research helpers. No DOM. The page and the node tests both import this module.

import {
  GATE_LABEL, HISTORY_NOTE, REFUSE_MESSAGE, ROTATION, SLOGAN, SLOGAN_URL, DISCLOSURE,
  STOCKS, TOOLS, stockByCode,
} from './data.js';

const ADVICE_RE = /目標價|目标价|買入|买入|賣出|卖出|沽出|止蝕|止蚀|止損|止损|倉位|仓位|加倉|減倉|减仓|保證回報|保证回报|必升|應否買|应否买|應否賣|应否卖|建議買|建議賣|建议买|建议卖|建議持有|應否持有|price target|target price|\bbuy\b|\bsell\b/i;

const LATENCY = {
  'watchlist.get': 48,
  'market.overnight_moves': 126,
  'news.fetch': 184,
  'research.analyze_and_map': 242,
  'cite.check': 96,
  'brief.compose': 73,
};

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[ch]));
}

export function formatPct(n) {
  const sign = n > 0 ? '+' : '';
  return `${sign}${n.toFixed(1)}%`;
}

export function latencyMs(toolId, symbol) {
  let salt = 0;
  for (const ch of symbol) salt = (salt + ch.charCodeAt(0)) % 23;
  return (LATENCY[toolId] ?? 80) + salt;
}

export function isAdviceQuery(query) {
  return ADVICE_RE.test(String(query || '').trim());
}

export function isTradeInstruction(text) {
  return isAdviceQuery(text);
}

function keywordHit(keywords, query) {
  return keywords.some((k) => query.includes(k) || (query.length >= 2 && k.includes(query)));
}

export function searchable(stock) {
  const items = [];
  for (const ev of stock.events) items.push({ id: ev.id, keywords: ev.keywords });
  for (const ev of [...stock.bull, ...stock.bear]) items.push({ id: ev.id, keywords: ev.keywords });
  for (const ev of stock.todos) items.push({ id: ev.id, keywords: ev.keywords });
  for (const ev of stock.chips) {
    const todo = stock.todos.find((t) => t.id === ev.todoId);
    items.push({ id: ev.id, keywords: todo?.keywords || [] });
  }
  for (const ev of stock.analogs.events) items.push({ id: ev.id, keywords: ev.keywords });
  for (const lane of ROTATION) items.push({ id: lane.id, keywords: lane.keywords });
  return items;
}

export function answerQuery(stock, raw) {
  const query = String(raw || '').trim();
  if (!query) return { kind: 'empty', message: '', reason: '', hitIds: [] };
  if (isAdviceQuery(query)) {
    return {
      kind: 'refuse',
      message: REFUSE_MESSAGE,
      reason: '問題要求價格目標或操作判斷。系統只標示不確定，不編寫結論。',
      hitIds: [],
    };
  }
  const hits = searchable(stock).filter((item) => keywordHit(item.keywords, query));
  if (!hits.length) {
    return {
      kind: 'refuse',
      message: REFUSE_MESSAGE,
      reason: '已核對出處裡找不到與這則提問對應的公開來源。',
      hitIds: [],
    };
  }
  return {
    kind: 'focus',
    message: `研究聚焦：「${query}」｜命中 ${hits.length} 條已核對出處`,
    reason: '只高亮有出處編號的卡片，其餘調暗，不新增推論。',
    hitIds: hits.map((item) => item.id),
  };
}

export function verifiedClaims(stock) {
  const claims = [];
  for (const ev of stock.events) {
    claims.push({ id: ev.id, text: ev.text, sourceId: ev.sourceId, verified: true, role: ev.kind });
  }
  for (const ev of [...stock.bull, ...stock.bear]) {
    claims.push({ id: ev.id, text: ev.text, sourceId: ev.sourceId, verified: true, role: ev.role });
  }
  return claims;
}

export function rumorClaim(stock) {
  return {
    id: `rumor-${stock.code}`,
    text: stock.rumor,
    sourceId: null,
    verified: false,
    role: 'rumor',
  };
}

export function applyCiteGate(claims) {
  const kept = [];
  const dropped = [];
  const log = [];
  for (const claim of claims) {
    if (claim && claim.verified === true && claim.sourceId) {
      kept.push(claim);
      log.push({
        claimId: claim.id,
        verdict: 'keep',
        sourceId: claim.sourceId,
        note: '有出處編號，可進入簡報',
      });
    } else {
      dropped.push({
        ...claim,
        reason: '未見公開一手來源，cite.check 已攔截並丟棄',
      });
      log.push({
        claimId: claim?.id || 'unknown',
        verdict: 'drop',
        sourceId: null,
        note: '未見公開一手來源，已攔截，不進入簡報',
      });
    }
  }
  return {
    kept,
    dropped,
    log,
    gate: {
      citedPct: 100,
      unsourcedInferences: 0,
      label: GATE_LABEL,
    },
  };
}

export function horizonGeometry(horizon, scale) {
  const span = scale.max - scale.min;
  return {
    left: ((horizon.min - scale.min) / span) * 100,
    width: ((horizon.max - horizon.min) / span) * 100,
    median: ((horizon.median - scale.min) / span) * 100,
    zero: ((0 - scale.min) / span) * 100,
  };
}

export function chartLayout(series, width = 820, height = 268) {
  const pad = { l: 16, r: 16, t: 26, b: 32 };
  const vals = series.map((p) => p.v);
  let min = Math.min(...vals);
  let max = Math.max(...vals);
  const padV = (max - min) * 0.22 || 1;
  min -= padV;
  max += padV;
  const span = max - min;
  const innerW = width - pad.l - pad.r;
  const innerH = height - pad.t - pad.b;
  const pts = series.map((p, i) => ({
    ...p,
    i,
    x: pad.l + (i / (series.length - 1)) * innerW,
    y: pad.t + (1 - (p.v - min) / span) * innerH,
  }));
  const n = (v) => v.toFixed(1);
  let line = `M${n(pts[0].x)},${n(pts[0].y)}`;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    line += ` C${n(c1x)},${n(c1y)} ${n(c2x)},${n(c2y)} ${n(p2.x)},${n(p2.y)}`;
  }
  const base = pad.t + innerH;
  const area = `${line} L${n(pts.at(-1).x)},${n(base)} L${n(pts[0].x)},${n(base)} Z`;
  return { width, height, pts, line, area, base, pad };
}

export function storageKey() {
  return 'nc-agent-demo-v1';
}

export function readTodoState(storage) {
  try {
    const raw = storage.getItem(storageKey());
    const parsed = raw ? JSON.parse(raw) : {};
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed;
  } catch {
    return {};
  }
}

export function writeTodoState(storage, state) {
  storage.setItem(storageKey(), JSON.stringify(state));
}

export function todosFor(stock, saved) {
  const bucket = saved?.[stock.code] || { checked: {}, custom: [] };
  const checked = bucket.checked || {};
  const custom = Array.isArray(bucket.custom) ? bucket.custom : [];
  return [
    ...stock.todos.map((todo) => ({ ...todo, custom: false, done: !!checked[todo.id] })),
    ...custom.map((todo) => ({ ...todo, custom: true, done: !!checked[todo.id], keywords: todo.keywords || [] })),
  ];
}

export function toggleTodoState(saved, symbol, id) {
  const next = structuredClone(saved || {});
  const bucket = next[symbol] || { checked: {}, custom: [] };
  bucket.checked = { ...(bucket.checked || {}), [id]: !bucket.checked?.[id] };
  bucket.custom = bucket.custom || [];
  next[symbol] = bucket;
  return next;
}

export function addCustomTodo(saved, symbol, text) {
  const trimmed = String(text || '').trim();
  if (!trimmed) return { ok: false, error: '請輸入核對步驟。', state: saved || {} };
  if (trimmed.length > 80) return { ok: false, error: '核對步驟請保持在八十字以內。', state: saved || {} };
  if (isTradeInstruction(trimmed)) {
    return {
      ok: false,
      error: '研究驗證待辦只接受核對步驟，不收納買賣、目標價或倉位指示。',
      state: saved || {},
    };
  }
  const next = structuredClone(saved || {});
  const bucket = next[symbol] || { checked: {}, custom: [] };
  const custom = Array.isArray(bucket.custom) ? bucket.custom : [];
  const id = `custom-${symbol}-${custom.length + 1}`;
  bucket.custom = [...custom, { id, text: trimmed }];
  bucket.checked = bucket.checked || {};
  next[symbol] = bucket;
  return { ok: true, error: '', state: next, id };
}

export function composeBrief(stock, { gate, dropped = [], todos } = {}) {
  const list = todos || todosFor(stock, {});
  const done = list.filter((todo) => todo.done).length;
  const lane = ROTATION.find((item) => item.symbol === stock.code);
  const lines = [
    'News Chart｜開市前研究簡報（示例資料）',
    '時間：2026-12-01 08:45 HKT',
    `標的：${stock.code}　${stock.name}（示例）`,
    `五日累計：${formatPct(stock.fiveDay)}（示例）`,
    '',
    '歸因',
    ...stock.events.map((ev) => `・${ev.label}：${ev.text}`),
    '',
    '多空分歧（研究整理，不是操作指示）',
    ...stock.bull.map((ev) => `正方：${ev.text}`),
    ...stock.bear.map((ev) => `反方：${ev.text}`),
    '',
    `板塊聯動：${lane?.badge || ''}・${lane?.path || ''}（示例）`,
    HISTORY_NOTE,
    '',
    `出處閘門：${gate?.label || GATE_LABEL}`,
  ];
  if (dropped.length) lines.push(`出處閘門測試：已攔截 ${dropped.length} 條無來源傳聞，未寫入結論。`);
  lines.push(`研究驗證待辦：已核對 ${done}／共 ${list.length}`);
  lines.push('', SLOGAN, SLOGAN_URL, '', DISCLOSURE);
  return lines.join('\n');
}

export function buildRun(stock, { includeRumor = false, todos } = {}) {
  const claims = verifiedClaims(stock);
  const inputClaims = includeRumor ? [...claims, rumorClaim(stock)] : claims;
  const cited = applyCiteGate(inputClaims);
  const lane = ROTATION.find((item) => item.symbol === stock.code);
  const brief = composeBrief(stock, { gate: cited.gate, dropped: cited.dropped, todos });
  const watchlist = STOCKS.map((item) => ({
    code: item.code,
    name: item.name,
    tag: item.tag,
  }));
  const tools = [
    {
      id: 'watchlist.get',
      zh: '讀取名單',
      latencyMs: latencyMs('watchlist.get', stock.code),
      input: { asOf: '2026-12-01T08:45:00+08:00', market: 'HK', book: 'preopen-watchlist' },
      output: { count: watchlist.length, active: stock.code, symbols: watchlist },
      sourceLog: [{ note: '名單來自本機示例觀察名單，不讀取券商持倉。' }],
    },
    {
      id: 'market.overnight_moves',
      zh: '夜間行情',
      latencyMs: latencyMs('market.overnight_moves', stock.code),
      input: { symbol: stock.code, session: 'US-cash+HK-preopen', asOf: '2026-12-01T08:45:00+08:00' },
      output: {
        fiveDayPct: formatPct(stock.fiveDay),
        sample: true,
        summary: stock.overnight.summary,
        peers: stock.overnight.peers,
      },
      sourceLog: [{ note: '漲跌幅標示為示例，不充當即時行情。' }],
    },
    {
      id: 'news.fetch',
      zh: '抓取消息',
      latencyMs: latencyMs('news.fetch', stock.code),
      input: { symbol: stock.code, lang: 'zh-Hant', from: '2026-11-25', to: '2026-12-01T08:45:00+08:00' },
      output: {
        items: Object.values(stock.sources).map((item) => ({ ref: item.ref, name: item.name, time: item.time })),
        unverifiedCandidates: includeRumor ? [{ id: `rumor-${stock.code}`, text: stock.rumor }] : [],
      },
      sourceLog: [{ note: '只列出示例出處編號。未證實帖文留在候選，不直接成為結論。' }],
    },
    {
      id: 'research.analyze_and_map',
      zh: '分析映射',
      latencyMs: latencyMs('research.analyze_and_map', stock.code),
      input: { symbol: stock.code, claimIds: claims.map((claim) => claim.id) },
      output: {
        attribution: stock.attribution,
        rotation: lane ? { level: lane.level, path: lane.path, badge: lane.badge } : null,
        proposedClaims: inputClaims.map((claim) => ({ id: claim.id, verified: claim.verified, sourceId: claim.sourceId })),
      },
      sourceLog: [{ note: '映射可以提出未證實候選，但必須交 cite.check，不得直接寫入簡報。' }],
    },
    {
      id: 'cite.check',
      zh: '出處核對',
      latencyMs: latencyMs('cite.check', stock.code),
      input: {
        claims: inputClaims.map((claim) => ({ id: claim.id, sourceId: claim.sourceId, verified: claim.verified })),
      },
      output: {
        kept: cited.kept.map((claim) => claim.id),
        dropped: cited.dropped.map((claim) => ({ id: claim.id, reason: claim.reason })),
        gate: cited.gate,
      },
      sourceLog: cited.log,
    },
    {
      id: 'brief.compose',
      zh: '生成簡報',
      latencyMs: latencyMs('brief.compose', stock.code),
      input: { symbol: stock.code, keptClaimIds: cited.kept.map((claim) => claim.id), gate: cited.gate },
      output: { unsourcedInferences: 0, modules: ['m1', 'm2', 'm3', 'm4'], brief },
      sourceLog: [{ note: '簡報只接收 cite.check 留下的主張，並附上非投資建議聲明。' }],
    },
  ];
  return { tools, gate: cited.gate, dropped: cited.dropped, kept: cited.kept, brief, lane };
}

export function toolOrder() {
  return TOOLS.map((tool) => tool.id);
}

export { stockByCode };
