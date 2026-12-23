// Page state and its URL form. Pure: no DOM, so links can be tested.
//
// A link holds the symbol, strategy and period, plus whatever differs from the defaults. Values are read
// from the hash first and the query string second, because /hsi-lab redirects with a query string.
// A preset or a year is stored as such, not as dates, so the link keeps ending on the latest data.

import { DEFAULT_OPTIONS } from '../engine/backtest.js';
import { getStrategy, defaultParams, normaliseParams } from '../strategies/index.js';
import { getRecipe, defaultCostPoints } from '../composition/recipes.js';
import { supportedTimeframe } from '../composition/slots.js';
import { ENTRY_RULES, EXIT_RULES, normaliseMatrix } from '../composition/matrix.js';
import { INTRADAY_TIMEFRAMES, TIMEFRAME_CHOICES, isHsiFutures, isIntradayTimeframe, lockedSymbol } from '../symbols.js';

export const PRESETS = Object.freeze([
  { id: '1y', label: '1年', years: 1 },
  { id: '3y', label: '3年', years: 3 },
  { id: '5y', label: '5年', years: 5 },
  { id: '10y', label: '10年', years: 10 },
  { id: '20y', label: '20年', years: 20 },
  { id: 'max', label: '全部', years: null },
]);

/** state key → URL key, for the plain numbers. Bounds stop a hand-edited link from asking for nonsense. */
export const NUMBERS = Object.freeze({
  capital: { url: 'cap', def: DEFAULT_OPTIONS.capital, min: 100, max: 1e9 },
  commission: { url: 'comm', def: DEFAULT_OPTIONS.commissionBps, min: 0, max: 200 },
  slippage: { url: 'slip', def: DEFAULT_OPTIONS.slippageBps, min: 0, max: 200 },
  stop: { url: 'sl', def: 0, min: 0, max: 90 },
  take: { url: 'tp', def: 0, min: 0, max: 1000 },
  maxbars: { url: 'mb', def: 0, min: 0, max: 5000 },
  rf: { url: 'rf', def: 0, min: 0, max: 20 },
  borrow: { url: 'bor', def: 0, min: 0, max: 100 },
});

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function clampNumber(key, value) {
  const spec = NUMBERS[key];
  const n = Number(value);
  if (value === '' || value == null || !Number.isFinite(n)) return null;
  return Math.min(spec.max, Math.max(spec.min, n));
}

export function initialState() {
  return {
    provider: 'site',
    symbol: 'SPY',
    strategy: 'td-sequential',
    params: defaultParams(getStrategy('td-sequential')),
    tf: '1d',
    exitTf: '5m',
    entryRule: 'clock',
    exitRule: 'reenter',
    clock: '09:30',
    confirm: 'none',
    flattenEod: true,
    exitAtr: 10,
    costPoints: defaultCostPoints('5m'),
    costTouched: false,
    recipe: '',
    sessionMode: 'dates',
    year: 'all',
    preset: '10y',
    from: '',
    to: '',
    short: false,
    adjust: true,
    ...Object.fromEntries(Object.entries(NUMBERS).map(([k, v]) => [k, v.def])),
  };
}

/** The stored HSI matrix answers this state; the browser engine does not run. */
export function isLab(state) {
  return state.provider === 'site' && isHsiFutures(state.symbol) && isIntradayTimeframe(state.tf);
}

export function withRecipe(state, id) {
  const r = getRecipe(id);
  if (!r) return { ...state, recipe: '' };
  return {
    ...state,
    provider: 'site',
    recipe: r.id,
    strategy: r.strategy,
    symbol: r.symbol,
    params: normaliseParams(getStrategy(r.strategy), r.params),
    tf: r.tf,
    exitTf: r.exitTf,
    entryRule: r.entryRule,
    exitRule: r.exitRule,
    clock: r.clock,
    confirm: r.confirm,
    flattenEod: r.flattenEod,
    exitAtr: r.params.atrLength,
    costPoints: r.costPoints,
    costTouched: false,
    sessionMode: r.sessionMode,
    year: r.year,
  };
}

/** Move a lab state onto the stored matrix. Daily states pass through untouched. */
export function lockToMatrix(state) {
  if (!isLab(state)) return { state, changes: [] };
  const { spec, changes } = normaliseMatrix(state);
  if (!changes.length) return { state: spec, changes };
  const next = { ...spec, recipe: '' };
  if (!next.costTouched) next.costPoints = defaultCostPoints(next.exitTf);
  return { state: next, changes };
}

/** @returns {{ state: object, changes: string[] }} `changes` lists link settings moved onto the matrix. */
export function parseUrl(search = '', hash = '') {
  const h = new URLSearchParams(String(hash).replace(/^#/, ''));
  const q = new URLSearchParams(search);
  const get = (k) => (h.has(k) ? h.get(k) : q.get(k));
  const has = (k) => h.has(k) || q.has(k);

  let s = initialState();
  if (getRecipe(get('recipe'))) s = withRecipe(s, get('recipe'));
  if (has('symbol')) s.symbol = /^hsimain$/i.test(get('symbol')) ? 'HSImain' : get('symbol').toUpperCase();
  if (has('strategy') && getStrategy(get('strategy')).id !== s.strategy) {
    s.strategy = getStrategy(get('strategy')).id;
    s.recipe = '';
    s.params = defaultParams(getStrategy(s.strategy));
  }
  if (TIMEFRAME_CHOICES.some((t) => t.id === get('tf'))) s.tf = get('tf');
  s.tf = supportedTimeframe(getStrategy(s.strategy), s.tf);
  s.exitTf = isIntradayTimeframe(s.tf) && !has('xtf') && !s.recipe ? s.tf : s.exitTf;
  if (INTRADAY_TIMEFRAMES.includes(get('xtf'))) s.exitTf = get('xtf');
  if (ENTRY_RULES.some((r) => r.id === get('entry'))) s.entryRule = get('entry');
  if (EXIT_RULES.some((r) => r.id === get('exit'))) s.exitRule = get('exit');
  if (/^\d{2}:\d{2}$/.test(get('clock') || '')) s.clock = get('clock');
  if (['none', 'daily'].includes(get('confirm'))) s.confirm = get('confirm');
  if (has('flat')) s.flattenEod = get('flat') !== '0';

  const raw = {};
  for (const source of [q, h]) for (const [k, v] of source) if (k.startsWith('p.')) raw[k.slice(2)] = v;
  s.params = normaliseParams(getStrategy(s.strategy), { ...s.params, ...raw });
  s.exitAtr = Number(get('xatr')) > 0 ? Number(get('xatr')) : (s.params.atrLength ?? s.exitAtr);

  s.costPoints = defaultCostPoints(s.exitTf);
  const cost = has('cost') && get('cost') !== '' ? Number(get('cost')) : NaN;
  if (cost >= 0 && cost <= 100) {
    s.costTouched = cost !== s.costPoints;
    s.costPoints = cost;
  }

  if (['year', 'dates'].includes(get('session'))) s.sessionMode = get('session');
  if (/^(all|\d{4})$/.test(get('year') || '')) s.year = get('year');
  if (PRESETS.some((p) => p.id === get('range'))) s.preset = get('range');
  if (s.sessionMode === 'dates' && !has('range') && (DATE.test(get('from') || '') || DATE.test(get('to') || ''))) {
    s.preset = 'custom';
    if (DATE.test(get('from') || '')) s.from = get('from');
    if (DATE.test(get('to') || '')) s.to = get('to');
  }
  if (has('short')) s.short = get('short') === '1';
  if (has('adj')) s.adjust = get('adj') !== '0';
  for (const [key, spec] of Object.entries(NUMBERS)) {
    const n = has(spec.url) ? clampNumber(key, get(spec.url)) : null;
    if (n != null) s[key] = n;
  }

  const lock = lockedSymbol(s.tf);
  if (lock) s.symbol = lock;
  return lockToMatrix(s);
}

/** Hash without the leading '#'. */
export function serialise(s) {
  const h = new URLSearchParams();
  const lab = isLab(s);
  if (s.provider === 'site') h.set('symbol', s.symbol);
  h.set('strategy', s.strategy);
  h.set('tf', s.tf);
  const def = defaultParams(getStrategy(s.strategy));
  for (const [k, v] of Object.entries(s.params)) if (v !== def[k]) h.set(`p.${k}`, typeof v === 'boolean' ? (v ? '1' : '0') : String(v));
  if (lab) {
    if (s.recipe) h.set('recipe', s.recipe);
    h.set('xtf', s.exitTf);
    h.set('entry', s.entryRule);
    if (s.entryRule !== 'flip') h.set('clock', s.clock);
    h.set('exit', s.exitRule);
    if (s.exitTf !== s.tf) h.set('xatr', String(s.exitAtr));
    if (s.costPoints !== defaultCostPoints(s.exitTf)) h.set('cost', String(s.costPoints));
  }
  if (s.sessionMode === 'year') {
    h.set('session', 'year');
    h.set('year', s.year);
  } else {
    if (lab) h.set('session', 'dates');
    if (s.preset === 'custom') {
      if (s.from) h.set('from', s.from);
      if (s.to) h.set('to', s.to);
    } else h.set('range', s.preset);
  }
  if (!lab) {
    if (s.short) h.set('short', '1');
    if (!s.adjust) h.set('adj', '0');
    for (const [key, spec] of Object.entries(NUMBERS)) if (s[key] !== spec.def) h.set(spec.url, String(s[key]));
  }
  return h.toString();
}

function shiftYears(date, years) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCFullYear(d.getUTCFullYear() - years);
  return d.toISOString().slice(0, 10);
}

/** From and To for a data set whose first and last bars are known. Presets count back from the last bar. */
export function resolveRange(s, first, last) {
  let from = first;
  let to = last;
  if (s.sessionMode === 'year') {
    if (/^\d{4}$/.test(s.year)) {
      from = `${s.year}-01-01`;
      to = `${s.year}-12-31`;
    }
  } else if (s.preset === 'custom') {
    from = s.from || first;
    to = s.to || last;
  } else {
    const preset = PRESETS.find((p) => p.id === s.preset);
    if (preset?.years) from = shiftYears(last, preset.years);
  }
  return { from: from < first ? first : from, to: to > last ? last : to };
}
