// What the stored HSI SuperTrend matrix holds, so the page can lock a control instead of
// sending the visitor to a "not computed" dead end.
//
// This mirrors the published score packs. When the external precompute adds an exit timeframe or an
// ATR length, extend the tables here (and RESULT_ATR in providers/hsi-results.js) to unlock it.

import { RESULT_ATR, RESULT_FACTOR, RESULT_SMOOTHING } from '../providers/hsi-results.js';

export const ENTRY_RULES = Object.freeze([
  { id: 'flip', label: '任何轉向 (Any flip)' },
  { id: 'clock', label: '定時方向 (Clock)' },
  { id: 'firstFlip', label: '定時後首次轉向 (First flip)' },
]);

export const EXIT_RULES = Object.freeze([
  { id: 'flat', label: '離場後當日收手 (Flat)' },
  { id: 'reenter', label: '只重入同一方向 (Re-enter)' },
  { id: 'reverse', label: '反手 (Reverse)' },
]);

export const CLOCKS = Object.freeze(['09:15', '09:30']);

export const EXIT_TIMEFRAMES = Object.freeze({
  '1m': Object.freeze(['1m', '5m']),
  '5m': Object.freeze(['1m', '5m']),
  '30m': Object.freeze(['1m', '5m', '30m']),
  '1h': Object.freeze(['1m', '5m', '30m', '1h']),
});

export const FIXED = Object.freeze({ factor: RESULT_FACTOR, smoothing: RESULT_SMOOTHING, confirm: 'none', flattenEod: true });

export function exitTimeframes(entryTf) {
  return EXIT_TIMEFRAMES[entryTf] || [];
}

const nearestAtr = (value) => RESULT_ATR.reduce((best, n) => (Math.abs(n - value) < Math.abs(best - value) ? n : best), RESULT_ATR[0]);

/**
 * Move lab settings onto the nearest stored combination.
 * `changes` names every setting that moved, so an old link is never adjusted silently.
 * @param {{ tf, exitTf, params: {atrLength, factor, smoothing}, exitAtr, entryRule, exitRule, clock, confirm, flattenEod }} spec
 */
export function normaliseMatrix(spec) {
  const changes = [];
  const out = { ...spec, params: { ...spec.params } };
  const set = (holder, key, value, text) => {
    if (holder[key] === value) return;
    changes.push(text(holder[key], value));
    holder[key] = value;
  };
  const pick = (list, value, fallback) => (list.includes(value) ? value : fallback);

  set(out.params, 'atrLength', nearestAtr(Number(out.params.atrLength) || RESULT_ATR[0]), (a, b) => `入場 ATR ${a} → ${b}`);
  set(out.params, 'factor', FIXED.factor, (a, b) => `ATR 倍數 ${a} → ${b}`);
  set(out.params, 'smoothing', FIXED.smoothing, (a, b) => `EMA 平滑 ${a} → ${b}`);
  const exits = exitTimeframes(out.tf);
  set(out, 'exitTf', pick(exits, out.exitTf, pick(exits, out.tf, exits.at(-1))), (a, b) => `離場週期 ${a} → ${b}`);
  if (out.exitTf === out.tf) out.exitAtr = out.params.atrLength;
  else set(out, 'exitAtr', nearestAtr(Number(out.exitAtr) || RESULT_ATR[0]), (a, b) => `離場 ATR ${a} → ${b}`);
  set(out, 'entryRule', pick(ENTRY_RULES.map((r) => r.id), out.entryRule, 'clock'), (a, b) => `入場規則 ${a} → ${b}`);
  set(out, 'exitRule', pick(EXIT_RULES.map((r) => r.id), out.exitRule, 'reenter'), (a, b) => `轉向後 ${a} → ${b}`);
  if (out.entryRule !== 'flip') set(out, 'clock', pick(CLOCKS, out.clock, '09:30'), (a, b) => `時鐘 ${a} → ${b}`);
  set(out, 'confirm', FIXED.confirm, () => '日線確認已關閉');
  set(out, 'flattenEod', FIXED.flattenEod, () => '收市平倉已開啟');
  return { spec: out, changes };
}

/** Every entry and exit rule stored for the same timeframes and ATR. They share one pack. */
export function ruleGrid() {
  const rows = [{ entryRule: 'flip', clock: null, label: '任何轉向' }];
  for (const clock of CLOCKS) rows.push({ entryRule: 'clock', clock, label: `${clock} 定時方向` });
  for (const clock of CLOCKS) rows.push({ entryRule: 'firstFlip', clock, label: `${clock} 後首次轉向` });
  return { rows, cols: EXIT_RULES.map((r) => ({ exitRule: r.id, label: r.label })) };
}
