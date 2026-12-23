// The Backtest page: reads the controls and the URL into `state`, gets a run (browser engine or stored
// HSI result), and paints it. State rules live in ui/state.js, HTML in ui/views.js, both without a DOM.

import { PROVIDERS, getProvider } from './providers/index.js';
import hsiFutures, { loadHsiDaily, loadHsiTape } from './providers/hsi-futures.js';
import { lookupHsiResult, scoreSiblings, RESULT_ATR, RESULT_DATA_START } from './providers/hsi-results.js';
import { lookupHsiOverlay } from './providers/hsi-overlay.js';
import { STRATEGIES, getStrategy, defaultParams, normaliseParams } from './strategies/index.js';
import { adjustForDividends, resample, indexAtOrAfter, indexAtOrBefore } from './engine/bars.js';
import { runBacktest } from './engine/backtest.js';
import { RECIPES, defaultCostPoints } from './composition/recipes.js';
import { compositionSlots, periodAvailability, supportedTimeframe } from './composition/slots.js';
import { CLOCKS, ENTRY_RULES, EXIT_RULES, exitTimeframes, ruleGrid } from './composition/matrix.js';
import { deskAssumptions } from './composition/assumptions.js';
import { TIMEFRAME_CHOICES, INTRADAY_TIMEFRAMES, isHsiFutures, isIntradayTimeframe, lockedSymbol, timeframeChoices } from './symbols.js';
import { BacktestCharts } from './charts.js';
import { NUMBERS, PRESETS, clampNumber, initialState, isLab, lockToMatrix, parseUrl, resolveRange, serialise, withRecipe } from './ui/state.js';
import { dayOf, daysBetween, hkt, int, pct, pts, ratio } from './ui/format.js';
import { engineReport, labReport, rollingWindow, sensitivityGrid } from './ui/report.js';
import * as views from './ui/views.js';
import * as exporters from './ui/exports.js';
import { esc } from '/assets/js/site.js';

const $ = (id) => document.getElementById(id);
const labelOf = (list, id) => list.find((x) => x.id === id)?.label || id;
const options = (list) => list.map((o) => `<option value="${esc(o.id)}">${esc(o.label)}</option>`).join('');

let state = initialState();
/** Settings an old link asked for that the matrix does not hold. Shown until the next change. */
let adjusted = [];
let symbols = [];
let uploaded = null;
let current = null;
let charts = null;
let heatWhich = 'strategy';
let priceWindow = 'recent';
const remembered = { daily: null, lab: null };

// ---------------------------------------------------------------- state changes
let timer = null;
function schedule(ms = 0) {
  clearTimeout(timer);
  timer = setTimeout(run, ms);
}

/** Every control goes through here: patch, move onto the matrix if needed, repaint, run. */
function change(patch, { keepRecipe = false, wait = 0, rebuild = false } = {}) {
  const next = { ...state, ...patch };
  if (!keepRecipe) next.recipe = '';
  const locked = lockToMatrix(next);
  state = locked.state;
  adjusted = [];
  if (rebuild) buildParams();
  syncControls();
  schedule(wait);
}

const costFor = (exitTf) => (state.costTouched ? {} : { costPoints: defaultCostPoints(exitTf) });

function pickTimeframe(tf) {
  const symbol = lockedSymbol(tf) || state.symbol;
  const patch = { tf, symbol };
  if (isIntradayTimeframe(tf)) {
    patch.exitTf = exitTimeframes(tf).includes(state.exitTf) ? state.exitTf : tf;
    Object.assign(patch, costFor(patch.exitTf));
  }
  change(patch);
}

function setMode(mode) {
  const lab = isLab(state);
  if ((mode === 'lab') === lab) return;
  remembered[lab ? 'lab' : 'daily'] = state;
  state = remembered[mode] || (mode === 'lab' ? withRecipe(initialState(), 'fast-response') : initialState());
  adjusted = [];
  buildParams();
  syncControls();
  schedule();
}

// ---------------------------------------------------------------- controls
function buildControls() {
  $('provider').innerHTML = options(PROVIDERS.map((p) => ({ id: p.id, label: p.name })));
  $('strategy').innerHTML = options(STRATEGIES.map((s) => ({ id: s.id, label: `${s.name} ${s.zh || ''}`.trim() })));
  $('presets').innerHTML = PRESETS.map((p) => `<button type="button" data-v="${p.id}">${p.label}</button>`).join('');
  $('recipe').innerHTML = `<option value="">自訂</option>${RECIPES.map((r) => `<option value="${esc(r.id)}"${r.stored ? '' : ' disabled'}>${esc(r.name)}${r.stored ? '' : '（未有成績）'}</option>`).join('')}`;
  $('entry-rule').innerHTML = options(ENTRY_RULES);
  $('exit-rule').innerHTML = options(EXIT_RULES);
  $('clock').innerHTML = options(CLOCKS.map((c) => ({ id: c, label: c })));
  for (const id of ['entry-atr', 'exit-atr']) $(id).innerHTML = options(RESULT_ATR.map((n) => ({ id: n, label: n })));

  const onButton = (id, fn) => $(id).addEventListener('click', (e) => {
    const b = e.target.closest('button[data-v]');
    if (b && b.getAttribute('aria-disabled') !== 'true') fn(b.dataset.v);
  });
  const onChange = (id, fn) => $(id).addEventListener('change', (e) => fn(e.target.value, e.target));

  onButton('mode', setMode);
  onChange('provider', (id) => {
    const intraday = isIntradayTimeframe(state.tf);
    change({ provider: id, ...(intraday ? { tf: '1d', sessionMode: 'dates' } : {}) });
  });
  onChange('symbol', (symbol) => change({ symbol, tf: isIntradayTimeframe(state.tf) && !isHsiFutures(symbol) ? '1d' : state.tf }));
  $('file').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      uploaded = await getProvider('csv').load(file);
      change({ provider: 'csv', preset: 'max', sessionMode: 'dates' });
    } catch (err) {
      uploaded = null;
      runToken += 1;
      showError(err);
    }
  });
  onChange('strategy', (id) => {
    const strategy = getStrategy(id);
    const params = defaultParams(strategy);
    const tf = supportedTimeframe(strategy, state.tf);
    change({ strategy: id, params, tf, exitAtr: params.atrLength ?? state.exitAtr }, { rebuild: true });
  });
  onButton('timeframe', pickTimeframe);
  onButton('exit-tf', (exitTf) => change({ exitTf, ...costFor(exitTf) }));
  onButton('presets', (preset) => change({ preset, sessionMode: 'dates' }));
  onButton('session-mode', (sessionMode) => change({ sessionMode }));
  onChange('year', (year) => change({ year, sessionMode: 'year' }));
  onChange('recipe', (id) => {
    if (!id) return change({});
    const next = withRecipe(state, id);
    return change(next, { keepRecipe: true, rebuild: true });
  });
  onChange('entry-rule', (entryRule) => change({ entryRule }));
  onChange('exit-rule', (exitRule) => change({ exitRule }));
  onChange('clock', (clock) => change({ clock }));
  onChange('entry-atr', (v) => change({ params: { ...state.params, atrLength: Number(v) } }, { rebuild: true }));
  onChange('exit-atr', (v) => change({ exitAtr: Number(v) }));
  $('cost-points').addEventListener('input', (e) => {
    const v = Number(e.target.value);
    if (e.target.value === '' || !(v >= 0)) return;
    change({ costPoints: Math.min(100, v), costTouched: true }, { wait: 350 });
  });
  for (const id of ['from', 'to']) onChange(id, (value) => {
    if (value) change({ from: $('from').value, to: $('to').value, preset: 'custom', sessionMode: 'dates' });
  });
  for (const key of Object.keys(NUMBERS)) $(key).addEventListener('input', (e) => {
    const v = clampNumber(key, e.target.value);
    if (v != null) change({ [key]: v }, { wait: 350, keepRecipe: true });
  });
  onChange('short', (_, el) => change({ short: el.checked }));
  onChange('adjust', (_, el) => change({ adjust: el.checked }));

  $('settings-toggle').addEventListener('click', () => {
    const open = $('settings').hidden;
    $('settings').hidden = !open;
    $('settings-toggle').setAttribute('aria-expanded', String(open));
  });
  $('share').addEventListener('click', async () => {
    writeUrl();
    let text = '已複製';
    try {
      await navigator.clipboard.writeText(location.href);
    } catch {
      text = '請複製網址列';
    }
    $('share').textContent = text;
    setTimeout(() => ($('share').textContent = '複製連結'), 1800);
  });
  for (const id of ['show-overlays', 'show-tdcounts', 'log-equity']) $(id).addEventListener('change', paintCharts);
  onButton('price-window', (v) => {
    priceWindow = v;
    press('price-window', v);
    charts?.showRecent(v === 'recent');
  });
  onButton('heat-which', (v) => {
    heatWhich = v;
    press('heat-which', v);
    if (current) $('heatmap').innerHTML = views.heatmap(current.report, v);
  });
  $('robust-run').addEventListener('click', runGrid);
  $('robust').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-row]');
    const pick = b && current?.grid?.[b.dataset.row]?.[b.dataset.col];
    if (pick) change(pick, { rebuild: true });
  });
  const toTrade = (e) => {
    const el = e.target.closest('[data-trade]');
    const t = el && current?.allTrades?.[el.dataset.trade];
    if (t) focusChart(t.entryTime, t.exitTime);
  };
  $('trades').addEventListener('click', toTrade);
  $('trade-bars').addEventListener('click', toTrade);
  $('annual').addEventListener('click', (e) => {
    const y = e.target.closest('button') && e.target.closest('tr')?.dataset.year;
    if (y) focusChart(`${y}-01-01`, `${y}-12-31`, 2);
  });
  $('exports').addEventListener('click', (e) => {
    const item = current?.exports?.[e.target.closest('button')?.dataset.i];
    if (item) download(item.file, item.make());
  });
  $('empty-actions').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) emptyActions[b.dataset.i].run();
  });
  window.addEventListener('hashchange', () => {
    readUrl();
    buildParams();
    syncControls();
    schedule();
  });
  let resize;
  window.addEventListener('resize', () => {
    clearTimeout(resize);
    resize = setTimeout(paintPlots, 150);
  });
}

function buildParams() {
  const s = getStrategy(state.strategy);
  $('strategy-summary').textContent = s.summary;
  $('param-presets').innerHTML = (s.presets || []).map((p) => `<button type="button" data-v="${esc(p.id)}">${esc(p.label)}</button>`).join('');
  $('param-presets').onclick = (e) => {
    const p = s.presets.find((x) => x.id === e.target.closest('button')?.dataset.v);
    if (p) change({ params: normaliseParams(s, p.params) }, { rebuild: true });
  };
  $('params').innerHTML = s.params.map((p) => {
    const v = state.params[p.key];
    const id = `data-param="${esc(p.key)}"`;
    const title = p.help ? ` title="${esc(p.help)}"` : '';
    if (p.type === 'boolean') return `<label class="check"${title}><input type="checkbox" ${id}${v ? ' checked' : ''}> ${esc(p.label)}</label>`;
    if (p.type === 'select') return `<label class="field wide"${title}><span>${esc(p.label)}</span><select class="select" ${id}>${p.options.map((o) => `<option value="${esc(o.value)}"${o.value === v ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}</select></label>`;
    return `<label class="field"${title}><span>${esc(p.label)}</span><input class="input num" type="number" ${id} value="${esc(v)}" min="${p.min ?? ''}" max="${p.max ?? ''}" step="${p.step ?? 'any'}"></label>`;
  }).join('');
  $('params').querySelectorAll('[data-param]').forEach((el) => {
    el.addEventListener(el.type === 'number' ? 'input' : 'change', () => {
      if (el.type === 'number' && (el.value === '' || !Number.isFinite(+el.value))) return;
      const params = normaliseParams(s, { ...state.params, [el.dataset.param]: el.type === 'checkbox' ? el.checked : el.value });
      change({ params }, { wait: el.type === 'number' ? 350 : 0 });
    });
    // The engine clamps to the allowed range; show the value it used once the visitor leaves the field.
    if (el.type === 'number') el.addEventListener('blur', () => { el.value = state.params[el.dataset.param]; });
  });
  const n = s.notes || {};
  $('strategy-rules').innerHTML = [['入場', n.entry], ['離場', n.exit], ['留意', n.caution]]
    .filter(([, text]) => text).map(([k, text]) => `<div><dt>${k}</dt><dd>${esc(text)}</dd></div>`).join('');
}

function press(id, value) {
  $(id).querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === value)));
}

function paintSymbols() {
  const lock = isIntradayTimeframe(state.tf);
  const groups = [...new Set(symbols.map((s) => s.group))];
  $('symbol').innerHTML = groups.map((g) => `<optgroup label="${esc(GROUPS[g] || g)}">${symbols.filter((s) => s.group === g)
    .map((s) => `<option value="${esc(s.symbol)}"${lock && !isHsiFutures(s.symbol) ? ' disabled' : ''}>${esc(s.symbol)} · ${esc(s.name)}</option>`).join('')}</optgroup>`).join('');
  $('symbol').value = state.symbol;
}
const GROUPS = {
  'Hong Kong': '港股 Hong Kong',
  'Indices & ETFs': '指數及 ETF',
  'US Large Caps': '美股大型股',
  'US Watchlist': '美股觀察名單',
  Crypto: '加密貨幣 Crypto',
};

function applySlot(id, slot) {
  const el = $(id);
  el.disabled = !slot.enabled;
  const box = el.closest('.field, .check');
  box.hidden = Boolean(slot.hidden);
  box.title = slot.reason || '';
  box.classList.toggle('is-off', !slot.enabled);
}

function setValue(id, value) {
  if (document.activeElement !== $(id)) $(id).value = value;
}

function syncControls() {
  const strategy = getStrategy(state.strategy);
  const lab = isLab(state);
  const file = getProvider(state.provider).kind === 'file';
  const inPoints = !file && isHsiFutures(state.symbol);
  const slots = compositionSlots(strategy, { symbol: state.symbol, timeframe: state.tf, exitTimeframe: state.exitTf, entryRule: state.entryRule });

  press('mode', lab ? 'lab' : 'daily');
  $('provider').value = state.provider;
  $('strategy').value = state.strategy;
  $('symbol-field').hidden = file;
  $('file-field').hidden = !file;
  if (symbols.length) paintSymbols();

  $('tf-label').textContent = lab ? '入場週期' : '週期';
  $('timeframe').innerHTML = timeframeChoices(state.symbol).map((t) => {
    const a = periodAvailability(strategy, state.symbol, t.id);
    const blocked = a.block || (file && t.intraday);
    const title = blocked ? a.reason || '自備檔案只支援日線數據。' : t.intraday && !lab ? '轉到恒指 Strategy Lab' : '';
    return `<button type="button" data-v="${t.id}"${blocked ? ' aria-disabled="true"' : ''}${title ? ` title="${esc(title)}"` : ''}>${t.label}</button>`;
  }).join('');
  press('timeframe', state.tf);

  $('compose-row').hidden = false;
  $('lab-controls').hidden = !lab;
  if (lab) {
    const stored = exitTimeframes(state.tf);
    $('exit-tf').innerHTML = INTRADAY_TIMEFRAMES.map((t) => `<button type="button" data-v="${t}"${stored.includes(t) ? '' : ` aria-disabled="true" title="成績包未有 ${state.tf} 入場、${t} 離場的組合"`}>${t}</button>`).join('');
    press('exit-tf', state.exitTf);
    const map = { recipe: 'recipe', 'entry-rule': 'entry', clock: 'clock', 'exit-rule': 'exitRule', confirm: 'confirm', 'entry-atr': 'entryAtr', 'exit-atr': 'exitAtr', flatten: 'flatten', 'cost-points': 'cost' };
    for (const [id, slot] of Object.entries(map)) applySlot(id, slots[slot]);
    $('recipe').value = state.recipe;
    $('entry-rule').value = state.entryRule;
    $('exit-rule').value = state.exitRule;
    $('clock').value = state.clock;
    $('confirm').value = state.confirm;
    $('flatten').checked = state.flattenEod;
    $('entry-atr').value = state.params.atrLength;
    $('exit-atr').value = state.exitAtr;
    setValue('cost-points', state.costPoints);
  }
  $('compose-hint').textContent = lab ? slots.hint : '';
  $('compose-hint').hidden = !lab;

  press('session-mode', state.sessionMode);
  $('year-field').hidden = state.sessionMode !== 'year';
  $('date-fields').hidden = state.sessionMode === 'year';
  press('presets', state.preset);

  for (const el of $('params').querySelectorAll('[data-param]')) el.disabled = lab;
  $('param-presets').hidden = lab;
  $('params').title = lab ? slots.study.reason : '';
  $('exec-fields').disabled = inPoints;
  for (const key of Object.keys(NUMBERS)) setValue(key, state[key]);
  $('short').checked = inPoints || state.short;
  $('borrow').disabled = !state.short;
  $('exec-hint').textContent = inPoints
    ? '恒指期貨以一張指數單位的點數計算，好淡倉皆做，不使用這些設定。'
    : '止蝕、止賺及最長持倉填 0 即關閉。借貨費只在容許沽空時適用。';
  $('adjust').checked = state.adjust;
  $('adjust').disabled = inPoints;
  paintAssumptions();
}

function paintAssumptions() {
  const mode = isLab(state) ? 'matrix' : state.provider === 'site' && isHsiFutures(state.symbol) ? 'hsi-daily' : 'equity';
  const risk = [state.stop && `止蝕 ${state.stop}%`, state.take && `止賺 ${state.take}%`, state.maxbars && `最長持倉 ${state.maxbars} 根`].filter(Boolean).join('、');
  const copy = deskAssumptions({
    mode,
    commission: state.commission,
    slippage: state.slippage,
    costPoints: state.costPoints,
    allowShort: state.short,
    shortBorrow: state.borrow,
    adjusted: state.adjust && (current?.dataset ? current.dataset.hasDividends : true),
    risk: risk ? `${risk}。` : '',
  });
  for (const k of ['line', 'fill', 'cost', 'session', 'data']) $(`assumptions-${k}`).textContent = copy[k];
}

function paintYears(first, last) {
  const years = [];
  for (let y = Number(last.slice(0, 4)); y >= Number(first.slice(0, 4)); y--) years.push(String(y));
  $('year').innerHTML = `<option value="all">全部年份</option>${years.map((y) => `<option value="${y}">${y}</option>`).join('')}`;
  $('year').value = state.year;
}

// ---------------------------------------------------------------- URL
function readUrl() {
  const parsed = parseUrl(location.search, location.hash);
  state = parsed.state;
  adjusted = parsed.changes;
}

function writeUrl() {
  const hash = `#${serialise(state)}`;
  if (location.hash !== hash || location.search) history.replaceState(null, '', location.pathname + hash);
}

// ---------------------------------------------------------------- run
let runToken = 0;

class SetupError extends Error {}

async function run() {
  clearTimeout(timer);
  const token = ++runToken;
  gridToken += 1;
  $('results').classList.add('loading');
  $('results').setAttribute('aria-busy', 'true');
  writeUrl();
  try {
    const next = isLab(state) ? await runLab() : await runDaily();
    if (token !== runToken) return;
    current = next;
    paint();
    if (next.overlayPending) await addOverlay(next, token);
  } catch (e) {
    if (token === runToken) showError(e);
  } finally {
    if (token === runToken) {
      $('results').classList.remove('loading');
      $('results').removeAttribute('aria-busy');
    }
  }
}

function lookupInput() {
  const same = state.exitTf === state.tf;
  const input = {
    strategy: state.strategy,
    entryTimeframe: state.tf,
    exitTimeframe: state.exitTf,
    atrLength: state.params.atrLength,
    exitAtrLength: same ? state.params.atrLength : state.exitAtr,
    entryRule: state.entryRule,
    clock: state.clock,
    exitRule: state.exitRule,
    factor: state.params.factor,
    smoothing: state.params.smoothing,
    confirm: state.confirm,
    flattenEod: state.flattenEod,
    costPoints: state.costPoints,
  };
  if (state.sessionMode === 'year') return { ...input, sessionMode: 'year', year: state.year };
  if (state.preset === 'custom') return { ...input, sessionMode: 'dates', from: state.from || RESULT_DATA_START, to: state.to || new Date().toISOString().slice(0, 10) };
  return { ...input, sessionMode: 'year', year: 'all', presetYears: PRESETS.find((p) => p.id === state.preset)?.years ?? null };
}

async function runLab() {
  const [view, tape] = await Promise.all([lookupHsiResult(lookupInput()), loadHsiTape()]);
  return { lab: true, state, view, tape, report: labReport(view), overlay: null, overlayPending: true, strategy: getStrategy(state.strategy) };
}

async function addOverlay(run, token) {
  let overlay = null;
  try {
    overlay = await lookupHsiOverlay(run.view);
  } catch (e) {
    console.warn(e.message);
  }
  if (token !== runToken) return;
  run.overlay = overlay?.candles.length ? overlay : null;
  run.overlayPending = false;
  paintLabStatus();
  paintCharts();
}

async function loadDataset(s) {
  if (s.provider === 'csv') {
    if (!uploaded) throw new SetupError('請先選擇一個 CSV 檔案。');
    return uploaded;
  }
  return isHsiFutures(s.symbol) ? loadHsiDaily() : getProvider('site').load(s.symbol);
}

async function runDaily() {
  const s = state;
  const strategy = getStrategy(s.strategy);
  const problem = strategy.check?.(s.params);
  if (problem) throw new SetupError(problem);
  const dataset = await loadDataset(s);
  const info = dataset.userSupplied || isHsiFutures(dataset.symbol) ? null : await getProvider('site').info();
  const inPoints = isHsiFutures(dataset.symbol) && !dataset.userSupplied;
  let bars = dataset.bars;
  if (s.adjust && dataset.hasDividends) bars = adjustForDividends(bars);
  bars = resample(bars, s.tf);
  const first = dayOf(dataset.bars[0].time);
  const last = dayOf(dataset.bars.at(-1).time);
  const range = resolveRange(s, first, last);
  const start = indexAtOrAfter(bars, range.from);
  const end = indexAtOrBefore(bars, range.to);
  if (end - start < 2) throw new SetupError(`所選範圍少於三根 K 線。${dataset.symbol} 的數據由 ${first} 至 ${last}，請放寬日期或改用較短週期。`);
  const engine = inPoints
    ? { start, end, allowShort: true, accounting: 'points' }
    : {
      start,
      end,
      capital: s.capital,
      commissionBps: s.commission,
      slippageBps: s.slippage,
      allowShort: s.short,
      shortBorrowPct: s.short ? s.borrow : 0,
      stopLossPct: s.stop,
      takeProfitPct: s.take,
      maxHoldBars: s.maxbars,
      riskFreeRate: s.rf / 100,
    };
  const result = runBacktest(bars, strategy, s.params, engine);
  return {
    lab: false,
    state: s,
    strategy,
    dataset,
    info,
    first,
    last,
    range,
    bars,
    engine,
    result,
    report: engineReport(result, { riskFreeRate: s.rf / 100 }),
    allTrades: [...result.trades, ...(result.openTrade ? [result.openTrade] : [])],
  };
}

// ---------------------------------------------------------------- empty and error states
let emptyActions = [];

function emptyState({ title, text, actions = [] }) {
  current = null;
  $('results').hidden = true;
  $('empty').hidden = false;
  $('empty-title').textContent = title;
  $('empty-text').textContent = text;
  emptyActions = actions;
  $('empty-actions').innerHTML = actions.map((a, i) => `<button type="button" class="btn${i ? '' : ' btn-primary'}" data-i="${i}">${esc(a.label)}</button>`).join('');
  $('notices').innerHTML = noticeHtml(adjustedNotice());
  $('data-status').innerHTML = '';
  $('status').textContent = title;
}

function showError(e) {
  const toLab = { label: '開啟恒指 Strategy Lab', run: () => setMode('lab') };
  const toDaily = { label: '返回日線研究', run: () => setMode('daily') };
  const reset = { label: '還原預設', run: () => { state = initialState(); buildParams(); syncControls(); schedule(); } };
  if (e?.code === 'bars-pending') {
    return emptyState({
      title: '恒指期貨日線未提供',
      text: '本站未有恒指期貨 (HSImain) 日線檔案，因此日線、週線及月線暫時不能回測。1m、5m、30m、1h 可在 Strategy Lab 查看。^HSI 是現貨指數，與期貨不同，不會自動代替。',
      actions: [toLab, { label: '改用 2800.HK 盈富基金', run: () => change({ symbol: '2800.HK' }) }],
    });
  }
  if (e?.code === 'results-pending') {
    return emptyState({
      title: e.message,
      text: '成績包以外的設定不會即時計算。可改選其他日期，或載入已儲存的組合。',
      actions: [{ label: '載入 Fast Response', run: () => change(withRecipe(state, 'fast-response'), { keepRecipe: true, rebuild: true }) }, toDaily],
    });
  }
  if (e instanceof SetupError) return emptyState({ title: '未能開始回測', text: e.message, actions: state.provider === 'csv' ? [toDailySite()] : [reset] });
  console.error(e);
  return emptyState({ title: '回測未能完成', text: e?.message || String(e), actions: [{ label: '重試', run: () => schedule() }, reset] });
}

const toDailySite = () => ({ label: '使用本站數據', run: () => change({ provider: 'site' }) });

// ---------------------------------------------------------------- paint
const adjustedNotice = () => (adjusted.length ? [['warn', `連結內有成績包沒有的設定，已改為最接近的組合：${adjusted.join('；')}。`]] : []);
const noticeHtml = (list) => list.map(([kind, text]) => `<div class="notice${kind ? ` notice-${kind}` : ''}">${esc(text)}</div>`).join('');

function paint() {
  const { report, lab } = current;
  $('empty').hidden = true;
  $('results').hidden = false;
  if (lab) paintLabHead();
  else paintDailyHead();
  paintAssumptions();
  $('kpis').innerHTML = views.kpis(report);

  const inPoints = report.points;
  const currency = current.dataset?.currency;
  $('performance').innerHTML = views.performanceTable(report, currency);
  $('trade-stats-wrap').hidden = lab;
  $('trade-stats').innerHTML = lab ? '' : views.tradeStatsTable(current.result.trades, { points: inPoints, currency });
  $('annual').innerHTML = lab ? views.labYearTable(current.view) : views.annualTable(report);
  $('perf-note').textContent = lab
    ? '* 扣成本後的勝率屬估算上限。成績包沒有好淡倉分拆及買入持有。首尾年份可能不足一年。'
    : '交易統計不包括未平倉。首尾年份可能不足一年。';
  $('heat-title').textContent = inPoints ? '每月淨點數' : '每月回報 (%)';
  $('heat-which').hidden = !report.benchmark;
  if (!report.benchmark) heatWhich = 'strategy';
  press('heat-which', heatWhich);
  $('heatmap').innerHTML = views.heatmap(report, heatWhich);
  $('heat-note').textContent = `灰色代表該月沒有變動。${inPoints ? '單位為指數點。' : ''}`;

  const bar = lab ? '每日' : { '1d': '每日', '1w': '每週', '1mo': '每月' }[current.state.tf];
  $('dist-title').textContent = `${bar}${inPoints ? '淨點數' : '回報'}分佈（不計零變動，兩端包括極端值）`;
  const window = rollingWindow(report);
  $('rolling-title').textContent = `滾動 Sharpe${window ? `（${window} 根 K 線）` : ''}`;
  $('drawdowns').innerHTML = views.drawdownTable(report);
  $('halves').innerHTML = views.halvesTable(report);
  $('distribution').innerHTML = views.distributionTable(report);

  paintRobustness();
  paintTrades();
  paintPlots();
  paintCharts();
  paintExports();
  const m = report.metrics;
  $('status').textContent = `${$('result-title').textContent}：${lab ? `淨點數 ${pts(m.netPoints)}` : inPoints ? `淨點數 ${pts(m.points)}` : `總回報 ${pct(m.totalReturn)}`}，Sharpe ${ratio(m.sharpe)}。`;
}

function paramText({ strategy, state: s }) {
  return strategy.params.map((p) => {
    const v = s.params[p.key];
    if (p.type === 'select') return p.options.find((o) => o.value === v)?.label;
    if (p.type === 'boolean') return v ? p.label : '';
    return `${p.label} ${v}`;
  }).filter(Boolean).join(' · ');
}

function paintDailyHead() {
  const { state: s, strategy, dataset, result, report, info, first, last, range } = current;
  const src = dataset.source || {};
  $('result-title').textContent = `${dataset.symbol} · ${strategy.name}`;
  $('result-sub').textContent = `${dataset.name} · ${labelOf(TIMEFRAME_CHOICES, s.tf)} · ${dayOf(result.times[0])} → ${dayOf(result.times.at(-1))} · ${int(result.times.length)} 根 K 線 · ${paramText(current)}`;
  const badges = [report.points ? '指數點' : s.adjust && dataset.hasDividends ? '總回報' : '只計價格', report.points || s.short ? '好倉及淡倉' : '只做好倉'];
  if (dataset.userSupplied) badges.unshift('自備檔案');
  $('run-badges').innerHTML = badges.map((b) => `<span class="badge">${b}</span>`).join('');

  if (s.sessionMode !== 'year') {
    setValue('from', range.from);
    setValue('to', range.to);
  }
  paintYears(first, last);
  $('from').min = $('to').min = first;
  $('from').max = $('to').max = last;

  const status = [[`${dataset.symbol} 最後一根日線`, last, src.stale]];
  if (info) status.push(['數據更新', `${hkt(info.generatedAt)} 香港時間`]);
  $('data-status').innerHTML = views.dataStatus(status);

  const notes = adjustedNotice();
  if (result.ruinedAt) notes.push(['error', `帳戶在 ${result.ruinedAt} 因沽空虧損歸零，其後停止交易。這套設定在期內會輸光本金。`]);
  if (dataset.userSupplied) notes.push(['', '價格來自自備檔案，本站沒有核實。']);
  if (src.stale) notes.push(['warn', `${dataset.symbol} 最近一次更新失敗，數據只到 ${last}。`]);
  if (dataset.symbol.startsWith('^')) notes.push(['', '指數不能直接買賣，亦不計股息。如要測試可買賣的總回報，可用 SPY、QQQ 或 2800.HK。']);
  if (s.sessionMode === 'dates' && s.preset === 'custom' && s.from && s.from < first) notes.push(['', `${dataset.symbol} 的數據由 ${first} 開始，回測由該日起計。`]);
  if (!current.allTrades.length) notes.push(['warn', '範圍內沒有觸發交易，成績等於持有現金。可放寬日期或調整參數。']);
  $('notices').innerHTML = noticeHtml(notes);
}

function paintLabHead() {
  const { state: s, view } = current;
  const p = view.params;
  const rule = `${labelOf(ENTRY_RULES, p.entryRule)}${p.clock ? ` ${p.clock}` : ''} · ${labelOf(EXIT_RULES, p.exitRule)}`;
  $('result-title').textContent = `HSImain · ATR SuperTrend ${s.tf}${s.exitTf === s.tf ? '' : ` → ${s.exitTf}`}`;
  $('result-sub').textContent = `恒指期貨 · ${p.from} → ${p.to} · ${int(view.metrics.sessionDays)} 個交易日 · ATR ${p.atrLength}${p.exitAtrLength === p.atrLength ? '' : ` / ${p.exitAtrLength}`} · ${rule} · 來回 ${p.costPoints} 點`;
  $('run-badges').innerHTML = '<span class="badge">預計成績包</span><span class="badge">指數點</span><span class="badge">好倉及淡倉</span>';
  if (s.sessionMode !== 'year') {
    setValue('from', p.from);
    setValue('to', p.to);
  }
  paintYears(view.coverage.first, view.coverage.last);
  $('from').min = $('to').min = view.coverage.first;
  $('from').max = $('to').max = view.coverage.last;
  $('notices').innerHTML = noticeHtml(adjustedNotice());
  paintLabStatus();
}

function paintLabStatus() {
  const { view, tape, overlay, overlayPending } = current;
  const { first, last, sessionDays } = view.coverage;
  const items = [['成績包', `${first} → ${last}（${int(sessionDays)} 個交易日）`]];
  const tapeDay = tape && dayOf(tape.last);
  const behind = tape ? daysBetween(last, tapeDay) : 0;
  items.push(['分鐘數據', tape ? `至 ${tape.last.slice(0, 16).replace('T', ' ')}` : '截止日期未能讀取', !tape]);
  if (behind > 1) items.push(['未計入成績', `成績包比分鐘數據早 ${behind} 日（曆日）完結`, true]);
  if (!overlayPending) items.push(['價格圖', overlay ? `至 ${dayOf(overlay.candles.at(-1).time)}` : '這個組合未有價格圖']);
  $('data-status').innerHTML = views.dataStatus(items);
}

function paintCharts() {
  if (!current) return;
  charts ??= new BacktestCharts(
    { price: $('chart-price'), equity: $('chart-equity'), drawdown: $('chart-dd') },
    { price: $('legend-price'), equity: $('legend-equity'), drawdown: $('legend-dd') },
  );
  const key = (cls, text) => `<i class="sw ${cls}"></i>${text}`;
  const { lab, report } = current;
  const bench = report.benchmark ? key('sw-bh', '買入持有') : '';
  $('dd-sub').innerHTML = key('sw-dd', '策略') + bench;
  $('log-wrap').hidden = report.points;
  if (lab) {
    const priced = Boolean(current.overlay);
    $('overlays-wrap').hidden = !priced;
    $('overlays-label').textContent = 'SuperTrend 及買賣標記';
    $('tdcounts-wrap').hidden = true;
    $('price-window').hidden = !priced;
    $('price-title').textContent = priced ? '價格與訊號' : '每日淨點數';
    $('price-sub').innerHTML = priced
      ? '成績包內的抽樣價格，可獨立捲動，與下面的每日曲線不同步。Buy / Sell 為已儲存的成交方向。'
      : current.overlayPending ? '正在讀取價格圖…' : '這個組合未有價格圖，改為顯示每日淨點數。';
    $('equity-title').textContent = '累計淨點數';
    $('equity-sub').innerHTML = key('sw-strat', '策略（扣成本後）');
    charts.renderLab({ report, overlay: current.overlay, show: { overlays: $('show-overlays').checked, recent: priceWindow === 'recent' } });
    return;
  }
  const { signal } = current.result;
  const drawn = [...(signal.overlays || []), ...(signal.panes || []).flatMap((p) => p.series)];
  $('overlays-wrap').hidden = !drawn.length;
  $('overlays-label').textContent = '指標線';
  $('tdcounts-wrap').hidden = current.strategy.id !== 'td-sequential';
  $('price-window').hidden = true;
  $('price-title').textContent = '價格與訊號';
  $('price-sub').innerHTML = `${key('sw-long', '買入')}${report.points || current.state.short ? key('sw-short', '沽空') : ''}${key('sw-exit', '離場（綠賺紅蝕）')}`;
  $('equity-title').textContent = report.points ? '累計點數' : '資金曲線';
  $('equity-sub').innerHTML = key('sw-strat', '策略') + bench + key('sw-pos', '底部色帶為持倉');
  charts.render({ bars: current.bars, result: current.result, show: { overlays: $('show-overlays').checked, tdCounts: $('show-tdcounts').checked, logEquity: $('log-equity').checked } });
}

function paintPlots() {
  if (!current) return;
  const { report, lab } = current;
  const wide = (id) => Math.max(260, $(id).clientWidth);
  $('histogram').innerHTML = views.histogramSvg(report, wide('histogram'));
  $('rolling').innerHTML = views.rollingSvg(report, wide('rolling'));
  if (!lab) $('trade-bars').innerHTML = views.tradeBarsSvg(current.result.trades, report.points, wide('trade-bars'));
}

function paintTrades() {
  const { lab, report } = current;
  $('trade-bars').hidden = lab;
  $('trades-title').textContent = lab ? '入場時段' : '交易紀錄';
  if (lab) {
    const html = views.labHourTable(current.view);
    $('trades').innerHTML = html;
    $('trades-note').textContent = `${html ? '* 估算上限。' : '入場時段只按整個檔案或整個年度儲存，自訂日期不提供。'}成績包沒有逐宗成交，因此不提供交易清單。`;
    return;
  }
  const { trades, openTrade } = current.result;
  $('trades').innerHTML = views.tradesTable(current.allTrades, { points: report.points, currency: current.dataset.currency });
  $('trades-note').textContent = `${int(trades.length)} 宗已平倉${openTrade ? '，1 宗未平倉按市價計算' : ''}。${report.points ? '' : `價格為計入滑價後的成交價${current.state.adjust && current.dataset.hasDividends ? '，已按股息調整' : ''}。`}按編號可放大該段走勢。`;
}

function focusChart(from, to, pad) {
  charts.focus(from, to, pad);
  $('chart-price').scrollIntoView({ block: 'center' });
}

// ---------------------------------------------------------------- robustness
let gridToken = 0;
const WARNING = '這不是樣本外測試。從多組參數中挑最好的一組，成績多半會偏高；附近各格同樣穩定才較可信。';

function paintRobustness() {
  $('robust-run').hidden = current.lab;
  $('robust-run').disabled = false;
  $('robust').innerHTML = '';
  if (!current.lab) {
    $('robust-note').textContent = `以同一時段及成本，重跑 25 組相近參數。${WARNING}`;
    return;
  }
  const { rows, cols } = ruleGrid();
  const p = current.view.params;
  const picks = rows.map((r) => cols.map((c) => ({ entryRule: r.entryRule, clock: r.clock, exitRule: c.exitRule })));
  const metrics = picks.map((line) => scoreSiblings(current.view, line));
  current.grid = picks.map((line) => line.map((c) => ({ entryRule: c.entryRule, exitRule: c.exitRule, ...(c.clock ? { clock: c.clock } : {}) })));
  $('robust-note').textContent = `同一成績包、同一時段及成本下的 15 種進出場規則。上行為 Sharpe，下行為淨點數，按格可切換。${WARNING}`;
  $('robust').innerHTML = views.robustnessTable({
    corner: '入場 ＼ 轉向後',
    cols: cols.map((c) => c.label),
    rows: rows.map((r, i) => ({
      label: r.label,
      cells: metrics[i].map((m, k) => m && {
        sharpe: m.sharpe,
        text: pts(m.netPoints),
        title: `${r.label}，${cols[k].label}：${int(m.trades)} 宗，最大回撤 ${pts(m.maxDrawdownPoints)}`,
        current: picks[i][k].entryRule === p.entryRule && picks[i][k].clock === p.clock && picks[i][k].exitRule === p.exitRule,
      }),
    })),
  });
}

async function runGrid() {
  const run = current;
  const token = ++gridToken;
  const grid = sensitivityGrid(run.strategy, run.state.params);
  const cells = grid.cells.map((line) => line.map((c) => c && { pending: true }));
  const draw = () => {
    $('robust').innerHTML = views.robustnessTable({
      corner: `${grid.y.label} ＼ ${grid.x.label}`,
      cols: grid.x.values,
      rows: grid.y.values.map((label, i) => ({ label, cells: cells[i] })),
    });
  };
  run.grid = grid.cells.map((line) => line.map((c) => c && { params: c.params }));
  $('robust-run').disabled = true;
  draw();
  for (let i = 0; i < cells.length; i++) {
    for (let k = 0; k < cells[i].length; k++) {
      const c = grid.cells[i][k];
      if (!c) continue;
      const { metrics: m } = runBacktest(run.bars, run.strategy, c.params, run.engine);
      const value = run.report.points ? pts(m.points) : pct(m.cagr);
      cells[i][k] = {
        sharpe: m.sharpe,
        text: value,
        title: `${grid.x.label} ${grid.x.values[k]}，${grid.y.label} ${grid.y.values[i]}：${int(m.trades)} 宗，最大回撤 ${run.report.points ? pts(m.maxDrawdownPoints) : pct(m.maxDrawdown)}`,
        current: c.current,
      };
    }
    await new Promise((done) => setTimeout(done));
    if (token !== gridToken) return;
    draw();
  }
  $('robust-run').disabled = false;
  $('robust-note').textContent = `上行為 Sharpe，下行為${run.report.points ? '淨點數' : '年化回報'}，其他設定不變，按格可套用。${WARNING}`;
}

// ---------------------------------------------------------------- exports
function paintExports() {
  const { lab, report, state: s } = current;
  const base = ['backtest', lab ? 'HSImain' : current.dataset.symbol, s.strategy, s.tf].join('-').replace(/[^\w.-]+/g, '_');
  const summary = () => exporters.summaryJson({
    page: location.href,
    note: 'Hypothetical result on historical data. Not a live order or advice.',
    mode: lab ? 'stored-matrix' : 'daily-engine',
    symbol: lab ? 'HSImain' : current.dataset.symbol,
    strategy: s.strategy,
    timeframe: s.tf,
    from: report.times[0],
    to: report.times.at(-1),
    params: lab ? current.view.params : s.params,
    execution: lab ? { costPoints: s.costPoints } : current.engine,
    data: lab
      ? { scorePack: current.view.coverage, minuteTapeTo: current.tape?.last ?? null }
      : { lastBar: current.last, generatedAt: current.info?.generatedAt ?? null, dividendAdjusted: s.adjust && current.dataset.hasDividends },
    sharpe: report.points ? 'daily net points, mean / sample stdev x sqrt(periods per year), no risk-free rate' : 'bar returns less risk-free, mean / sample stdev x sqrt(measured bars per year)',
    metrics: report.metrics,
    buyAndHold: report.benchmarkMetrics,
    ruinedAt: current.result?.ruinedAt ?? null,
  });
  current.exports = lab
    ? [
      { label: '每日淨點數 CSV', file: `${base}-daily.csv`, make: () => exporters.storedDailyCsv(current.view) },
      { label: '每月 CSV', file: `${base}-months.csv`, make: () => exporters.storedMonthsCsv(current.view) },
      { label: '每年 CSV', file: `${base}-years.csv`, make: () => exporters.storedYearsCsv(current.view) },
      { label: '摘要 JSON', file: `${base}-summary.json`, make: summary },
    ]
    : [
      { label: '交易 CSV', file: `${base}-trades.csv`, make: () => exporters.tradesCsv(current.result) },
      { label: '資金曲線 CSV', file: `${base}-curve.csv`, make: () => exporters.curveCsv(current.result) },
      { label: '每月 CSV', file: `${base}-months.csv`, make: () => exporters.monthsCsv(current.result) },
      { label: '摘要 JSON', file: `${base}-summary.json`, make: summary },
    ];
  $('exports').innerHTML = current.exports.map((x, i) => `<button type="button" class="btn btn-sm" data-i="${i}">${x.label}</button>`).join('');
}

function download(name, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: name.endsWith('.json') ? 'application/json' : 'text/csv' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---------------------------------------------------------------- boot
async function init() {
  buildControls();
  readUrl();
  buildParams();
  syncControls();
  try {
    // The lab does not need the daily catalog, so a catalog failure must not block a stored result.
    const futures = await hsiFutures.listSymbols();
    symbols = futures;
    const site = getProvider('site').listSymbols().then((list) => { symbols = [...list, ...futures]; });
    if (isLab(state)) site.then(syncControls, (e) => console.warn(e.message));
    else await site;
    const known = symbols.some((s) => s.symbol === state.symbol);
    syncControls();
    if (!known) throw new SetupError(`本站沒有 ${state.symbol} 的日線數據。請在標的選單選擇其他標的。`);
    await run();
  } catch (e) {
    showError(e);
  }
}

init();
