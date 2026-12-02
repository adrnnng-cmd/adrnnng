// Pre-open research terminal. Static, no network calls.

import {
  HEADER_PILL, REFUSE_PRESETS, ROTATION, STOCKS, TOOLS, sourceById,
} from './data.js';
import {
  addCustomTodo, answerQuery, buildRun, chartLayout, escapeHtml, formatPct,
  horizonGeometry, readTodoState, toggleTodoState, todosFor, writeTodoState,
} from './logic.js';

const STEP_LABEL = { pending: '等候', running: '執行中', done: '已完成' };
const PIN = {
  driver: { stroke: '#10B981', fill: '#10B981', ink: '#060D1A' },
  mid: { stroke: '#38BDF8', fill: '#0C1629', ink: '#7DD3FC' },
  noise: { stroke: '#94A3B8', fill: '#334155', ink: '#E2E8F0' },
  uncertain: { stroke: '#F59E0B', fill: '#060D1A', ink: '#FCD34D' },
};

export function initialState(overrides = {}) {
  return {
    symbol: '0700.HK',
    query: '',
    noise: true,
    includeRumor: false,
    drawer: null,
    stepStatus: {},
    running: false,
    todos: {},
    todoDraft: '',
    todoError: '',
    activeLane: null,
    activeAnalog: null,
    highlightTodo: null,
    copied: '',
    runCount: 0,
    ...overrides,
  };
}

function stockOf(state) {
  return STOCKS.find((item) => item.code === state.symbol) || STOCKS[0];
}

function stepStatus(state, id) {
  return state.stepStatus?.[id] || 'done';
}

function mark(id, focus) {
  if (!focus || focus.kind !== 'focus') return '';
  return focus.hitIds.includes(id) ? 'is-hit' : 'is-dim';
}

function jsonBlock(value) {
  return escapeHtml(JSON.stringify(value, null, 2));
}

function renderChart(stock, state) {
  const layout = chartLayout(stock.series);
  const grids = [0.2, 0.4, 0.6, 0.8].map((g) => {
    const y = layout.pad.t + (layout.base - layout.pad.t) * g;
    return `<line x1="${layout.pad.l}" y1="${y.toFixed(1)}" x2="${layout.width - layout.pad.r}" y2="${y.toFixed(1)}" stroke="rgba(148,163,184,0.16)" />`;
  }).join('');
  const pins = stock.events.filter((ev) => state.noise || ev.kind !== 'noise').map((ev) => {
    const pt = layout.pts[ev.at];
    const tone = PIN[ev.kind] || PIN.uncertain;
    const badgeY = Math.max(18, pt.y - 34);
    return `<g class="pin pin-${ev.kind}" data-open-source="${escapeHtml(ev.sourceId)}" role="button" tabindex="0" aria-label="${escapeHtml(ev.label)}">
      <line x1="${pt.x.toFixed(1)}" y1="${pt.y.toFixed(1)}" x2="${pt.x.toFixed(1)}" y2="${(badgeY + 12).toFixed(1)}" stroke="${tone.stroke}" stroke-width="2" ${ev.kind === 'uncertain' ? 'stroke-dasharray="3 3"' : ''} />
      <circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="5.5" fill="${ev.kind === 'uncertain' ? '#060D1A' : tone.fill}" stroke="${tone.stroke}" stroke-width="2" />
      <circle cx="${pt.x.toFixed(1)}" cy="${badgeY.toFixed(1)}" r="12" fill="${tone.fill}" stroke="${tone.stroke}" stroke-width="2" />
      <text x="${pt.x.toFixed(1)}" y="${(badgeY + 4).toFixed(1)}" text-anchor="middle" fill="${tone.ink}" font-size="13" font-weight="700">${escapeHtml(ev.n)}</text>
    </g>`;
  }).join('');
  const labels = layout.pts.map((pt) => `<text x="${pt.x.toFixed(1)}" y="${layout.height - 8}" text-anchor="middle" fill="rgba(148,163,184,0.86)" font-size="13">${escapeHtml(pt.t)}</text>`).join('');
  return `<svg viewBox="0 0 ${layout.width} ${layout.height}" role="img" aria-label="${escapeHtml(stock.code)} 近五日示例走勢">
    <defs>
      <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.34"/>
        <stop offset="100%" stop-color="#38BDF8" stop-opacity="0"/>
      </linearGradient>
    </defs>
    ${grids}
    <path d="${layout.area}" fill="url(#areaFill)"></path>
    <path d="${layout.line}" fill="none" stroke="#38BDF8" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"></path>
    ${pins}
    ${labels}
  </svg>`;
}

function renderBar(stock, state) {
  const attr = stock.attribution;
  const parts = [
    { key: 'driver', pct: attr.driver, cls: attr.driverTone === 'cyan' ? 'bar-cyan' : 'bar-driver', label: attr.driverLabel },
    { key: 'uncertain', pct: attr.uncertain, cls: 'bar-uncertain', label: '不確定' },
    { key: 'noise', pct: attr.noise, cls: 'bar-noise', label: '已過濾噪音' },
  ].filter((part) => state.noise || part.key !== 'noise');
  const sum = parts.reduce((total, part) => total + part.pct, 0) || 1;
  const segments = parts.map((part) => `<span class="${part.cls}" style="width:${((part.pct / sum) * 100).toFixed(2)}%"></span>`).join('');
  const legend = parts.map((part) => `<span class="lg"><i class="sw ${part.cls}"></i>${escapeHtml(part.label)} ${part.pct}%（示例）</span>`).join('');
  return `<div class="impact">
    <div class="impact-title">${escapeHtml(stock.impactTitle)}</div>
    <div class="bar-track" role="img" aria-label="歸因比例（示例）">${segments}</div>
    <div class="bar-legend">${legend}</div>
    ${state.noise ? '' : '<p class="fine">已隱藏已過濾市場噪音。圖條只保留其餘部分，百分比仍是原示例口徑。</p>'}
  </div>`;
}

function renderEvents(stock, state, focus) {
  const events = stock.events.filter((ev) => state.noise || ev.kind !== 'noise');
  return `<div class="anno-row">${events.map((ev) => `<article class="anno anno-${ev.kind} ${mark(ev.id, focus)}" data-ev="${escapeHtml(ev.id)}">
      <button type="button" class="anno-open" data-open-source="${escapeHtml(ev.sourceId)}">
        <span class="chip chip-${ev.kind === 'driver' ? 'bull' : ev.kind === 'mid' ? 'sage' : ev.kind === 'noise' ? 'noise' : 'amber'}">${escapeHtml(ev.label)}</span>
        <p>${escapeHtml(ev.text)}</p>
        ${ev.note ? `<span class="chip chip-noise">${escapeHtml(ev.note)}</span>` : `<span class="src">來源連結</span>`}
      </button>
    </article>`).join('')}</div>`;
}

function renderCases(stock, focus) {
  const list = (items, kind) => items.map((item) => `<li class="${mark(item.id, focus)}" data-ev="${escapeHtml(item.id)}">
    <button type="button" class="case-btn" data-open-source="${escapeHtml(item.sourceId)}">
      <span>${escapeHtml(item.text)}</span>
      <span class="src">來源連結</span>
    </button>
  </li>`).join('');
  return `<article class="case case-bull">
      <h3><span>多</span>正方論據（Bull Case）</h3>
      <ul>${list(stock.bull, 'bull')}</ul>
    </article>
    <article class="case case-bear">
      <h3><span>空</span>反方風險（Bear Case）</h3>
      <ul>${list(stock.bear, 'bear')}</ul>
    </article>`;
}

function renderLanes(state, focus) {
  const active = state.activeLane || `lane-${state.symbol.slice(0, 4)}`;
  const lanes = ROTATION.map((lane) => {
    const on = lane.id === active ? 'is-on' : '';
    return `<button type="button" class="lane lane-${lane.level} ${on} ${mark(lane.id, focus)}" data-lane="${escapeHtml(lane.id)}" data-ev="${escapeHtml(lane.id)}">
      <span class="node node-cat">
        <span class="node-k">${escapeHtml(lane.catalystKicker)}</span>
        <span class="node-t">${escapeHtml(lane.catalyst)}</span>
        <span class="node-pct">${escapeHtml(lane.catalystPct)}</span>
      </span>
      <span class="arrow" aria-hidden="true"></span>
      <span class="node node-path">${escapeHtml(lane.path)}</span>
      <span class="arrow" aria-hidden="true"></span>
      <span class="node node-hk">
        <span class="node-t">${escapeHtml(lane.symbol)}（示例）</span>
        <span class="node-sub">${escapeHtml(lane.transmission)} <b>${escapeHtml(lane.badge)}</b></span>
      </span>
    </button>`;
  }).join('');
  const lane = ROTATION.find((item) => item.id === active) || ROTATION[0];
  const source = sourceById(lane.sourceId);
  return `<div class="lanes">${lanes}</div>
    <div class="legend-row">
      <span><i class="ln ln-hi"></i>高關聯・板塊共振</span>
      <span><i class="ln ln-mid"></i>中關聯・估值對標</span>
      <span><i class="ln ln-lo"></i>關聯不足・標示不確定</span>
      <span><i class="ln ln-noise"></i>噪音已過濾・傳導已核對</span>
    </div>
    <div class="lane-detail" id="lane-detail">
      <p>${escapeHtml(lane.detail)}</p>
      <div class="detail-actions">
        <button type="button" class="text-btn" data-open-source="${escapeHtml(lane.sourceId)}">查看出處：${escapeHtml(source?.name || '示例日誌')}</button>
        <button type="button" class="text-btn" data-symbol="${escapeHtml(lane.symbol)}">檢視 ${escapeHtml(lane.symbol)}</button>
      </div>
    </div>`;
}

function renderAnalogs(stock, state, focus) {
  const scale = stock.analogs.scale;
  const rows = stock.analogs.horizons.map((horizon) => {
    const geo = horizonGeometry(horizon, scale);
    return `<div class="range-row">
      <div class="range-lab">${escapeHtml(horizon.label)}</div>
      <div class="range">
        <span class="range-zero" style="left:${geo.zero.toFixed(2)}%"></span>
        <span class="range-span" style="left:${geo.left.toFixed(2)}%;width:${geo.width.toFixed(2)}%"></span>
        <span class="range-med" style="left:${geo.median.toFixed(2)}%"></span>
      </div>
      <div class="range-stat"><b>中位數 ${formatPct(horizon.median)}</b><span>${formatPct(horizon.min)} ~ ${formatPct(horizon.max)}</span></div>
    </div>`;
  }).join('');
  const ticks = [scale.min, 0, Math.round((scale.max + scale.min) / 2) === 0 ? scale.max / 2 : Math.round(scale.max / 2), scale.max];
  const uniqueTicks = [...new Set(ticks)].sort((a, b) => a - b);
  const axis = uniqueTicks.map((tick) => {
    const left = ((tick - scale.min) / (scale.max - scale.min)) * 100;
    return `<span style="left:${left.toFixed(2)}%">${tick > 0 ? '+' : ''}${tick}%</span>`;
  }).join('');
  const selected = stock.analogs.events.find((ev) => ev.id === state.activeAnalog);
  const table = stock.analogs.events.map((ev) => `<button type="button" class="analog-row ${state.activeAnalog === ev.id ? 'is-on' : ''} ${mark(ev.id, focus)}" data-analog="${escapeHtml(ev.id)}" data-ev="${escapeHtml(ev.id)}">
      <span>${escapeHtml(ev.name)}</span>
      <span class="date">${escapeHtml(ev.date)}</span>
      <span class="${ev.t5 >= 0 ? 'num-up' : 'num-down'}">${formatPct(ev.t5)}</span>
    </button>`).join('');
  return `<div class="forest">
      <div class="axis"><span></span><span class="axis-scale">${axis}</span><span>示例區間</span></div>
      ${rows}
    </div>
    <div class="analog-table">
      <div class="analog-head"><span>示例事件</span><span>日期</span><span>T+5 日</span></div>
      ${table}
    </div>
    <div class="analog-detail">${selected ? escapeHtml(selected.detail) : '點選下方示例事件，查看該次情境的統計說明。'}</div>
    <p class="history-note">客觀歷史統計參考，不構成未來收益預測或保證</p>`;
}

function renderTodos(stock, state, focus) {
  const items = todosFor(stock, state.todos);
  const done = items.filter((todo) => todo.done).length;
  return `<ol class="todo-list">${items.map((todo) => `<li class="${state.highlightTodo === todo.id ? 'is-current' : ''} ${mark(todo.id, focus)}" data-ev="${escapeHtml(todo.id)}" id="${escapeHtml(todo.id)}">
      <label>
        <input type="checkbox" data-todo-toggle="${escapeHtml(todo.id)}" ${todo.done ? 'checked' : ''}>
        <span>${escapeHtml(todo.text)}</span>
      </label>
    </li>`).join('')}</ol>
    <p class="todo-count">已核對 ${done}／共 ${items.length}</p>
    <form id="todo-form" class="todo-form">
      <label for="todo-draft">加入核對項</label>
      <div class="todo-add">
        <input id="todo-draft" name="todo" maxlength="80" value="${escapeHtml(state.todoDraft)}" placeholder="例如：核對成交額口徑" autocomplete="off">
        <button type="submit">加入</button>
      </div>
      ${state.todoError ? `<p class="form-error" role="alert">${escapeHtml(state.todoError)}</p>` : ''}
    </form>`;
}

function renderDrawer(state, run) {
  if (!state.drawer) return '';
  if (state.drawer.type === 'source') {
    const source = sourceById(state.drawer.id);
    if (!source) {
      return `<div class="backdrop"><div class="drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
        <button type="button" class="drawer-x" data-dismiss>關閉</button>
        <h2 id="drawer-title">未見公開來源</h2>
        <p>這則內容沒有可展示的出處。系統不會把它寫成因果。</p>
      </div></div>`;
    }
    return `<div class="backdrop"><div class="drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
      <button type="button" class="drawer-x" data-dismiss>關閉</button>
      <p class="kicker">出處</p>
      <h2 id="drawer-title">${escapeHtml(source.name)}</h2>
      <dl class="source-dl">
        <div><dt>時間</dt><dd>${escapeHtml(source.time)}</dd></div>
        <div><dt>出處編號</dt><dd>${escapeHtml(source.ref)}</dd></div>
        <div><dt>渠道</dt><dd>${escapeHtml(source.venue)}</dd></div>
        <div><dt>摘錄</dt><dd>${escapeHtml(source.excerpt)}</dd></div>
      </dl>
      <p class="fine">示例資料。編號與摘錄用來展示溯源欄位，並非即時文件，亦非單一公告的定位結果。</p>
      <p><a href="${escapeHtml(source.url)}" target="_blank" rel="noopener noreferrer">前往公開渠道首頁</a></p>
    </div></div>`;
  }
  const tool = run.tools.find((item) => item.id === state.drawer.id) || run.tools[0];
  return `<div class="backdrop"><div class="drawer drawer-wide" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
    <button type="button" class="drawer-x" data-dismiss>關閉</button>
    <p class="kicker">Tool Trace</p>
    <h2 id="drawer-title">${escapeHtml(tool.id)}</h2>
    <p class="tool-meta">${escapeHtml(tool.zh)}　·　${tool.latencyMs} ms　·　${escapeHtml(STEP_LABEL[stepStatus(state, tool.id)])}</p>
    <h3>輸入</h3>
    <pre>${jsonBlock(tool.input)}</pre>
    <h3>輸出</h3>
    <pre>${jsonBlock(tool.output)}</pre>
    <h3>出處核對日誌</h3>
    <pre>${jsonBlock(tool.sourceLog)}</pre>
  </div></div>`;
}

export function renderApp(state) {
  const stock = stockOf(state);
  const focus = answerQuery(stock, state.query);
  const todos = todosFor(stock, state.todos);
  const run = buildRun(stock, { includeRumor: state.includeRumor, todos });
  const dropped = run.dropped;
  const pipeline = run.tools.map((tool, index) => {
    const status = stepStatus(state, tool.id);
    return `<button type="button" class="step is-${status}" data-open-tool="${escapeHtml(tool.id)}" aria-label="${escapeHtml(tool.id)} ${STEP_LABEL[status]}">
      <span class="step-ico">${status === 'done' ? '✓' : status === 'running' ? '…' : index + 1}</span>
      <span class="step-code">${escapeHtml(tool.id).replaceAll('.', '.<wbr>').replaceAll('_', '_<wbr>')}</span>
      <span class="step-zh">${escapeHtml(tool.zh)}</span>
      <span class="step-meta">${status === 'done' ? `${tool.latencyMs} ms` : STEP_LABEL[status]}</span>
    </button>`;
  }).join('');
  const watch = STOCKS.map((item) => `<button type="button" class="stock ${item.code === stock.code ? 'is-on' : ''}" data-symbol="${escapeHtml(item.code)}" aria-current="${item.code === stock.code ? 'true' : 'false'}">
      <i class="sdot sdot-${item.tone}"></i>
      <span><b>${escapeHtml(item.code)}（示例）</b><small>${escapeHtml(item.name)}　${escapeHtml(item.tag)}</small></span>
      <em>${item.code === stock.code ? '檢視中' : escapeHtml(item.rail)}</em>
    </button>`).join('');
  const presets = [...stock.presets.map((query) => ({ label: query, query })), ...REFUSE_PRESETS]
    .map((preset) => `<button type="button" class="preset" data-query="${escapeHtml(preset.query)}">${escapeHtml(preset.label)}</button>`)
    .join('');
  const chips = stock.chips.map((chip) => `<button type="button" class="chip chip-cream ${mark(chip.id, focus)}" data-ev="${escapeHtml(chip.id)}" data-jump-todo="${escapeHtml(chip.todoId)}">${escapeHtml(chip.label)}</button>`).join('');
  const copied = state.copied === 'copied'
    ? '已複製研究簡報摘要'
    : state.copied === 'manual'
      ? '瀏覽器未允許剪貼簿，摘要在下方，可手動選取'
      : '';

  return `<div class="terminal" id="top" data-ready="1" data-symbol="${escapeHtml(stock.code)}" data-runs="${state.runCount || 0}">
    <header class="topbar">
      <div class="brand">
        <span class="logo" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 22 22" fill="none"><path d="M2.5 15.5 L7 11.5 L10.5 13.8 L19.5 5.5" stroke="#38BDF8" stroke-width="2" stroke-linecap="round"/><path d="M14.5 5.5 H19.5 V10.2" stroke="#38BDF8" stroke-width="2" stroke-linecap="round"/></svg></span>
        <span>
          <span class="brand-name">News Chart</span>
          <span class="brand-sub">Origin 14 Limited</span>
        </span>
        <span class="product-title">開市前投研副駕</span>
      </div>
      <div class="top-right">
        <p class="honesty-badge"><i></i><span>${escapeHtml(HEADER_PILL)}</span></p>
        <p class="meta-time"><span>情境時間</span> 08:45 HKT</p>
      </div>
    </header>
    <div class="workspace">
      <aside class="rail panel">
        <div class="side-h">
          <p class="kicker">WATCHLIST</p>
          <h2>我的港股觀察名單</h2>
        </div>
        <div class="watch-list">${watch}</div>
        <button type="button" class="run-btn" id="run-pipeline" ${state.running ? 'disabled' : ''}>執行 08:45 開市前研究</button>
        <p class="fine rail-note">每日 08:45 的研究節奏。此頁以示例資料重播六個工具，不會下單。</p>
        <button type="button" class="gate-btn ${state.includeRumor ? 'is-on' : ''}" id="cite-toggle" aria-pressed="${state.includeRumor ? 'true' : 'false'}">出處閘門測試（Cite-or-Drop）</button>
        <div class="rumor-box" id="rumor-box" data-open="${state.includeRumor ? '1' : '0'}">
          ${state.includeRumor
            ? `<p class="rumor-k">被攔截的輸入，並非研究結論</p><p>${escapeHtml(stock.rumor)}</p><p class="rumor-drop">cite.check：已攔截並丟棄。簡報維持 ${escapeHtml(run.gate.label)}。</p>`
            : '<p>按此注入一則沒有一手來源的市場傳聞，觀察 cite.check 如何攔截。</p>'}
          ${state.includeRumor && dropped[0] ? `<p class="rumor-id">丟棄編號 ${escapeHtml(dropped[0].id)}</p>` : ''}
        </div>
      </aside>
      <div class="main">
        <div class="main-h">
          <div>
            <p class="kicker">開市前研究簡報　·　2026-12-01 08:45 HKT（概念演示）</p>
            <h1>${escapeHtml(stock.code)}（示例）　${escapeHtml(stock.name)}　${escapeHtml(stock.headline)}</h1>
          </div>
          <p class="scene-pill">場景一・信息研究與快速決策</p>
        </div>
        <div class="pipeline" id="pipeline" aria-label="智能體工具調用流程">${pipeline}</div>
        <form id="query-form" class="querybar">
          <label for="query">自訂研究提問（研究聚焦）</label>
          <div class="query-row">
            <input id="query" name="query" value="${escapeHtml(state.query)}" placeholder="例如：南向資金、毛利率、供應鏈" autocomplete="off">
            <button type="submit">聚焦</button>
          </div>
          <div class="presets">${presets}</div>
        </form>
        <div id="focus-banner" class="focus-banner is-${focus.kind}" ${focus.kind === 'empty' ? 'hidden' : ''}>
          <p data-focus-msg>${escapeHtml(focus.message)}</p>
          <p data-focus-reason>${escapeHtml(focus.reason)}</p>
        </div>
        <div class="gate" id="gate">
          <span class="gate-ico" aria-hidden="true">✓</span>
          <span>
            <strong id="gate-label">${escapeHtml(run.gate.label)}</strong>
            <small>cite.check 已完成　·　無出處不輸出${state.includeRumor ? `　·　今次攔截 ${dropped.length} 條` : ''}</small>
          </span>
        </div>
        <nav class="jumps" aria-label="模組">
          <a href="#mod-1">模組 01</a>
          <a href="#mod-2">模組 02</a>
          <a href="#mod-3">模組 03</a>
          <a href="#mod-4">模組 04</a>
          <a href="#todos">研究驗證待辦</a>
        </nav>
        <div class="pair">
          <section class="panel module" id="mod-1" data-module="1">
            <div class="panel-h">
              <div><p class="kicker">模組 01</p><h2>股價異動歸因與新聞影響視覺化</h2></div>
              <button type="button" class="chip chip-sage" id="noise-toggle" aria-pressed="${state.noise ? 'true' : 'false'}">${state.noise ? '隱藏已過濾市場噪音' : '顯示已過濾市場噪音'}</button>
            </div>
            <div class="panel-body">
              <div class="chart-head">
                <p class="ticker"><b>${escapeHtml(stock.code)}（示例）</b><span>近五日走勢　·　示例資料</span></p>
                <p class="pct ${stock.fiveDay > 0 ? 'pct-up' : stock.fiveDay < 0 ? 'pct-down' : 'pct-flat'}">${formatPct(stock.fiveDay)}<small>五日累計（示例）</small></p>
              </div>
              <div class="chart-wrap">${renderChart(stock, state)}</div>
              ${renderEvents(stock, state, focus)}
              ${renderBar(stock, state)}
            </div>
          </section>
          <section class="panel module" id="mod-2" data-module="2">
            <div class="panel-h">
              <div><p class="kicker">模組 02</p><h2>多空核心分歧備忘錄</h2></div>
              <span class="chip chip-cream">${escapeHtml(stock.code)}（示例）</span>
            </div>
            <div class="panel-body">
              ${renderCases(stock, focus)}
              <div class="verify">
                <h3>關鍵勝負驗證指標</h3>
                <div class="verify-chips">${chips}</div>
              </div>
            </div>
          </section>
        </div>
        <div class="pair">
          <section class="panel module" id="mod-3" data-module="3">
            <div class="panel-h">
              <div><p class="kicker">模組 03</p><h2>主題與板塊聯動圖譜</h2></div>
              <span class="chip chip-sage">隔夜美股 → 港股觀察名單</span>
            </div>
            <div class="panel-body">
              <div class="lane-head"><span>隔夜美股龍頭／主題催化</span><span>傳導路徑</span><span>你的港股觀察名單</span></div>
              ${renderLanes(state, focus)}
            </div>
          </section>
          <section class="panel module" id="mod-4" data-module="4">
            <div class="panel-h">
              <div><p class="kicker">模組 04</p><h2>歷史同類事件情境對照</h2></div>
            </div>
            <div class="panel-body">
              <p class="notice">同類事件歷史表現脈絡（示例統計・非未來預測）</p>
              ${renderAnalogs(stock, state, focus)}
            </div>
          </section>
        </div>
        <section class="panel module" id="todos" data-module="todos">
          <div class="panel-h">
            <div><p class="kicker">研究驗證待辦</p><h2>核對步驟，不包含操作指示</h2></div>
            <button type="button" class="chip chip-sage" id="copy-brief">複製研究簡報摘要</button>
          </div>
          <div class="panel-body">
            ${copied ? `<p class="toast" id="toast" role="status">${escapeHtml(copied)}</p>` : '<p class="toast" id="toast" role="status" hidden></p>'}
            ${renderTodos(stock, state, focus)}
            <h3 class="brief-h">簡報預覽</h3>
            <pre id="brief-text">${escapeHtml(run.brief)}</pre>
          </div>
        </section>
      </div>
    </div>
    ${renderDrawer(state, run)}
  </div>`;
}

function paintFocus(state) {
  const stock = stockOf(state);
  const focus = answerQuery(stock, state.query);
  const banner = document.getElementById('focus-banner');
  if (!banner) return;
  banner.hidden = focus.kind === 'empty';
  banner.className = `focus-banner is-${focus.kind}`;
  const msg = banner.querySelector('[data-focus-msg]');
  const reason = banner.querySelector('[data-focus-reason]');
  if (msg) msg.textContent = focus.message;
  if (reason) reason.textContent = focus.reason;
  const hits = new Set(focus.hitIds);
  document.querySelectorAll('[data-ev]').forEach((el) => {
    const on = focus.kind === 'focus';
    el.classList.toggle('is-hit', on && hits.has(el.dataset.ev));
    el.classList.toggle('is-dim', on && !hits.has(el.dataset.ev));
  });
}

export function boot(root = document) {
  const app = root.querySelector('#app');
  if (!app) return;
  const state = initialState();
  let runToken = 0;
  let scrollTodo = false;
  try {
    state.todos = readTodoState(root.defaultView?.localStorage || localStorage);
  } catch {
    state.todos = {};
  }

  function render() {
    const y = root.defaultView ? root.defaultView.scrollY : window.scrollY;
    const active = root.activeElement;
    const focusId = active && active.id ? active.id : '';
    const selection = focusId && active.selectionStart != null ? [active.selectionStart, active.selectionEnd] : null;
    app.innerHTML = renderApp(state);
    const view = root.defaultView || window;
    view.scrollTo(0, y);
    if (focusId) {
      const el = root.getElementById(focusId);
      if (el) {
        el.focus({ preventScroll: true });
        if (selection && el.setSelectionRange) {
          try { el.setSelectionRange(selection[0], selection[1]); } catch { /* date inputs */ }
        }
      }
    }
    if (scrollTodo && state.highlightTodo) {
      scrollTodo = false;
      root.getElementById(state.highlightTodo)?.scrollIntoView({ block: 'center' });
    }
  }

  function storage() {
    return root.defaultView?.localStorage || localStorage;
  }

  async function runPipeline() {
    if (state.running) return;
    const token = ++runToken;
    const symbol = state.symbol;
    state.running = true;
    state.stepStatus = Object.fromEntries(TOOLS.map((tool) => [tool.id, 'pending']));
    render();
    const view = root.defaultView || window;
    const params = new URLSearchParams(view.location.search);
    let delay = 340;
    if (params.has('instant')) delay = 0;
    else if (params.has('step')) delay = Number(params.get('step')) || 0;
    else if (view.matchMedia('(prefers-reduced-motion: reduce)').matches) delay = 0;
    for (const tool of TOOLS) {
      if (token !== runToken || state.symbol !== symbol) return;
      state.stepStatus[tool.id] = 'running';
      render();
      await new Promise((resolve) => setTimeout(resolve, delay));
      if (token !== runToken || state.symbol !== symbol) return;
      state.stepStatus[tool.id] = 'done';
      render();
    }
    if (token !== runToken) return;
    state.running = false;
    state.runCount += 1;
    render();
  }

  app.addEventListener('click', (event) => {
    const dismiss = event.target.closest('[data-dismiss]');
    if (dismiss || event.target.classList?.contains('backdrop')) {
      state.drawer = null;
      render();
      return;
    }
    const symbolBtn = event.target.closest('button[data-symbol]');
    if (symbolBtn) {
      runToken += 1;
      state.symbol = symbolBtn.dataset.symbol;
      state.query = '';
      state.includeRumor = false;
      state.drawer = null;
      state.activeLane = `lane-${symbolBtn.dataset.symbol.slice(0, 4)}`;
      state.activeAnalog = null;
      state.highlightTodo = null;
      state.todoError = '';
      state.todoDraft = '';
      state.copied = '';
      state.running = false;
      state.stepStatus = {};
      render();
      return;
    }
    if (event.target.closest('#run-pipeline')) {
      runPipeline();
      return;
    }
    if (event.target.closest('#cite-toggle')) {
      state.includeRumor = !state.includeRumor;
      render();
      return;
    }
    if (event.target.closest('#noise-toggle')) {
      state.noise = !state.noise;
      render();
      return;
    }
    const preset = event.target.closest('[data-query]');
    if (preset) {
      state.query = preset.dataset.query;
      render();
      return;
    }
    const source = event.target.closest('[data-open-source]');
    if (source) {
      state.drawer = { type: 'source', id: source.dataset.openSource };
      render();
      return;
    }
    const tool = event.target.closest('[data-open-tool]');
    if (tool) {
      state.drawer = { type: 'trace', id: tool.dataset.openTool };
      render();
      return;
    }
    const lane = event.target.closest('[data-lane]');
    if (lane) {
      state.activeLane = lane.dataset.lane;
      render();
      return;
    }
    const analog = event.target.closest('[data-analog]');
    if (analog) {
      state.activeAnalog = analog.dataset.analog;
      render();
      return;
    }
    const jump = event.target.closest('[data-jump-todo]');
    if (jump) {
      state.highlightTodo = jump.dataset.jumpTodo;
      scrollTodo = true;
      render();
    }
  });

  app.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && state.drawer) {
      state.drawer = null;
      render();
      return;
    }
    if ((event.key === 'Enter' || event.key === ' ') && event.target.closest?.('[data-open-source]') && event.target.closest('g')) {
      event.preventDefault();
      state.drawer = { type: 'source', id: event.target.closest('[data-open-source]').dataset.openSource };
      render();
    }
  });

  app.addEventListener('input', (event) => {
    if (event.target.id === 'query') {
      state.query = event.target.value;
      paintFocus(state);
    } else if (event.target.id === 'todo-draft') {
      state.todoDraft = event.target.value;
    }
  });

  app.addEventListener('change', (event) => {
    const box = event.target.closest('[data-todo-toggle]');
    if (!box) return;
    state.todos = toggleTodoState(state.todos, state.symbol, box.dataset.todoToggle);
    try { writeTodoState(storage(), state.todos); } catch { /* private mode */ }
    render();
  });

  app.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (event.target.id === 'query-form') {
      state.query = event.target.query.value;
      render();
      return;
    }
    if (event.target.id === 'todo-form') {
      const result = addCustomTodo(state.todos, state.symbol, state.todoDraft);
      state.todoError = result.ok ? '' : result.error;
      if (result.ok) {
        state.todos = result.state;
        state.todoDraft = '';
        try { writeTodoState(storage(), state.todos); } catch { /* private mode */ }
      }
      render();
      return;
    }
  });

  app.addEventListener('click', async (event) => {
    if (!event.target.closest('#copy-brief')) return;
    const text = root.getElementById('brief-text')?.textContent || '';
    try {
      await navigator.clipboard.writeText(text);
      state.copied = 'copied';
    } catch {
      state.copied = 'manual';
    }
    render();
  });

  render();
}

if (typeof document !== 'undefined') boot(document);
