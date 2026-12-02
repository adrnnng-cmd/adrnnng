import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { buildSitemaps, repoRoot } from '../sitemap.mjs';
import { DISCLOSURE, GATE_LABEL, HEADER_PILL, HISTORY_NOTE, REFUSE_MESSAGE, SLOGAN, SLOGAN_URL, STOCKS, TOOLS } from '../../agent-demo/data.js';
import {
  addCustomTodo, answerQuery, applyCiteGate, buildRun, composeBrief, escapeHtml,
  horizonGeometry, isAdviceQuery, readTodoState, toggleTodoState, verifiedClaims, writeTodoState,
} from '../../agent-demo/logic.js';
import { initialState, renderApp } from '../../agent-demo/app.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');

// Simplified-only code points. Shared characters such as 行、核、情 stay out of this set.
const SIMPLIFIED = new Set('国这为发经东车门长马贝见对时从产质价买卖联开关检标记录实现观视觉预测报导闻讯网请问题总结论据资过滤历类场决策复执行观察名单腾讯亚团债势确传动链驱风险来处议与还书头体学尔并应当样没种广无现机监软据云后个证应检'.split(''));
for (const shared of '行名察策') SIMPLIFIED.delete(shared);

function read(rel) {
  return readFileSync(join(root, rel), 'utf8');
}

test('six tools keep the slide order and four watchlist names', () => {
  assert.deepEqual(TOOLS.map((tool) => tool.id), [
    'watchlist.get',
    'market.overnight_moves',
    'news.fetch',
    'research.analyze_and_map',
    'cite.check',
    'brief.compose',
  ]);
  assert.deepEqual(STOCKS.map((stock) => [stock.code, stock.name]), [
    ['0700.HK', '騰訊控股'],
    ['9988.HK', '阿里巴巴'],
    ['1211.HK', '比亞迪股份'],
    ['3690.HK', '美團'],
  ]);
  assert.equal(STOCKS[0].tag, '主因驅動已核對');
  assert.equal(STOCKS[1].tag, '中關聯・估值對標');
  assert.match(STOCKS[2].tag, /關聯不足/);
  assert.match(STOCKS[3].tag, /噪音已過濾/);
});

test('cite.check drops an unsourced rumor and keeps the gate at zero unsourced inferences', () => {
  const stock = STOCKS[0];
  const clean = buildRun(stock);
  assert.equal(clean.dropped.length, 0);
  assert.equal(clean.gate.unsourcedInferences, 0);
  assert.equal(clean.gate.citedPct, 100);
  assert.equal(clean.gate.label, GATE_LABEL);
  const noisy = buildRun(stock, { includeRumor: true });
  assert.equal(noisy.dropped.length, 1);
  assert.equal(noisy.dropped[0].sourceId, null);
  assert.match(noisy.dropped[0].reason, /攔截/);
  assert.equal(noisy.gate.unsourcedInferences, 0);
  assert.equal(noisy.kept.length, clean.kept.length);
  const forced = applyCiteGate([{ id: 'x', text: '沒有出處的句子', verified: true, sourceId: null }]);
  assert.equal(forced.kept.length, 0);
  assert.equal(forced.dropped.length, 1);
  for (const claim of verifiedClaims(stock)) assert.ok(claim.sourceId);
});

test('research questions focus cited evidence and refuse price or trade asks', () => {
  const tencent = STOCKS[0];
  const focus = answerQuery(tencent, '南向資金');
  assert.equal(focus.kind, 'focus');
  assert.ok(focus.hitIds.length >= 1);
  for (const ask of ['目標價是多少', '應否買入', '請給倉位', 'sell now']) {
    const refused = answerQuery(tencent, ask);
    assert.equal(refused.kind, 'refuse', ask);
    assert.equal(refused.message, REFUSE_MESSAGE);
    assert.deepEqual(refused.hitIds, []);
  }
  assert.equal(answerQuery(tencent, '完全無關的冷門詞彙甲乙丙').kind, 'refuse');
  assert.equal(isAdviceQuery('核對南向資金'), false);
  const byd = answerQuery(STOCKS[2], '供應鏈');
  assert.equal(byd.kind, 'focus');
  assert.ok(byd.hitIds.includes('1211-e1'));
});

test('0700 historical ranges match the proposal geometry', () => {
  const scale = STOCKS[0].analogs.scale;
  const t1 = horizonGeometry(STOCKS[0].analogs.horizons[0], scale);
  assert.ok(Math.abs(t1.left - 24.375) < 0.01);
  assert.ok(Math.abs(t1.width - 43.125) < 0.01);
  assert.ok(Math.abs(t1.median - 45) < 0.01);
  assert.equal(HISTORY_NOTE, '客觀歷史統計參考，不構成未來收益預測或保證');
});

test('brief is traditional research copy with the licence disclosure', () => {
  const brief = composeBrief(STOCKS[0], { gate: { label: GATE_LABEL }, dropped: [{ id: 'rumor' }] });
  assert.match(brief, new RegExp(GATE_LABEL.replace(/[|｜]/g, '｜')));
  assert.match(brief, /0700\.HK/);
  assert.match(brief, /騰訊控股/);
  assert.match(brief, /已攔截 1 條/);
  assert.ok(brief.includes(DISCLOSURE));
  assert.ok(brief.includes(SLOGAN));
  assert.ok(brief.includes(SLOGAN_URL));
  assert.ok(brief.includes(HISTORY_NOTE));
  const body = brief.replace(DISCLOSURE, '');
  assert.doesNotMatch(body, /買入|賣出|目標價|倉位|止蝕|持有建議/);
  const uncertain = composeBrief(STOCKS[2], { gate: { label: GATE_LABEL } });
  assert.match(uncertain, /拒絕寫成因果|未見已核對主因/);
});

test('verification todos persist, reject trade instructions, and escape markup', () => {
  const memory = new Map();
  const storage = {
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => memory.set(key, value),
  };
  let saved = {};
  const added = addCustomTodo(saved, '0700.HK', '核對成交額口徑');
  assert.equal(added.ok, true);
  saved = toggleTodoState(added.state, '0700.HK', '0700-south');
  writeTodoState(storage, saved);
  const again = readTodoState(storage);
  assert.equal(again['0700.HK'].checked['0700-south'], true);
  assert.equal(again['0700.HK'].custom[0].text, '核對成交額口徑');
  for (const bad of ['買入一千股', '目標價 400', '把倉位提高']) {
    const rejected = addCustomTodo(saved, '0700.HK', bad);
    assert.equal(rejected.ok, false, bad);
    assert.match(rejected.error, /不收納/);
  }
  const hostile = addCustomTodo({}, '9988.HK', '<img src=x onerror="alert(1)">');
  const html = renderApp(initialState({ symbol: '9988.HK', todos: hostile.state }));
  assert.match(html, /&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;/);
  assert.doesNotMatch(html, /<img src=x/);
  assert.equal(escapeHtml(`a<b>&"'`), 'a&lt;b&gt;&amp;&quot;&#39;');
});

test('rendered terminal exposes modules, tools, pill and ticker switch', () => {
  const html = renderApp(initialState());
  assert.match(html, new RegExp(HEADER_PILL));
  assert.match(html, /股價異動歸因與新聞影響視覺化/);
  assert.match(html, /多空核心分歧備忘錄/);
  assert.match(html, /主題與板塊聯動圖譜/);
  assert.match(html, /歷史同類事件情境對照/);
  assert.match(html, /研究驗證待辦/);
  assert.match(html, /執行 08:45 開市前研究/);
  assert.match(html, /出處閘門測試（Cite-or-Drop）/);
  assert.match(html, /自訂研究提問（研究聚焦）/);
  assert.match(html, /隱藏已過濾市場噪音/);
  assert.match(html, /100% 結論已核對出處｜0 條無來源推斷/);
  for (const tool of TOOLS) assert.match(html, new RegExp(tool.id.replace('.', '\\.')));
  for (const stock of STOCKS) assert.match(html, new RegExp(stock.code.replace('.', '\\.')));
  assert.match(html, /data-symbol="0700\.HK"/);
  const other = renderApp(initialState({ symbol: '1211.HK' }));
  assert.match(other, /供應鏈證據不足，標示不確定/);
  assert.match(other, /已核對主因 0%/);
  const traced = renderApp(initialState({ drawer: { type: 'trace', id: 'cite.check' } }));
  assert.match(traced, /cite\.check/);
  assert.match(traced, /出處核對日誌/);
  const cited = renderApp(initialState({ drawer: { type: 'source', id: '0700-earn' } }));
  assert.match(cited, /NC-DEMO-0700-EARN/);
  assert.match(cited, /示例摘錄/);
  const focused = renderApp(initialState({ query: '南向資金' }));
  assert.match(focused, /is-hit/);
  assert.match(focused, /研究聚焦：「南向資金」/);
  const refused = renderApp(initialState({ query: '目標價是多少' }));
  assert.match(refused, new RegExp(REFUSE_MESSAGE));
  assert.doesNotMatch(refused, /is-hit/);
});

test('demo page is noindex and stays out of the sitemap', () => {
  const html = read('agent-demo/index.html');
  assert.match(html, /lang="zh-Hant-HK"/);
  assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
  assert.ok(html.includes(DISCLOSURE));
  assert.match(html, /href="https:\/\/news-chart\.com"/);
  assert.ok(html.includes(SLOGAN));
  assert.match(html, /href="\.\/demo\.css"/);
  assert.match(html, /src="\.\/app\.js"/);
  const built = buildSitemaps(repoRoot());
  assert.equal(built.pages.some((page) => page.loc.includes('agent-demo')), false);
});

test('demo copy does not use simplified-only characters', () => {
  const chunks = [
    read('agent-demo/index.html'),
    read('agent-demo/data.js'),
    read('agent-demo/app.js'),
    read('agent-demo/demo.css'),
    read('agent-demo/logic.js').replace(/const ADVICE_RE = .*/, ''),
  ];
  for (const stock of STOCKS) chunks.push(renderApp(initialState({ symbol: stock.code, includeRumor: true })));
  const offenders = [];
  chunks.forEach((text, index) => {
    for (const ch of text) if (SIMPLIFIED.has(ch)) offenders.push(`chunk ${index} has ${ch}`);
  });
  assert.deepEqual([...new Set(offenders)], []);
  assert.match(read('agent-demo/logic.js'), /目标价/);
  assert.match(read('agent-demo/logic.js'), /买入/);
});
