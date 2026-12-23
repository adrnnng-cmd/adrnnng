// Which composition controls change the run that is on screen.
// The row itself is always shown. A control that the current strategy and
// period do not read is disabled, with a short reason, instead of being left
// live and ignored. A setting the stored matrix has no result for is locked the
// same way (daily confirm, flatten off, factor, smoothing).
//
// Clock, exit, confirm, flatten, and point cost turn on for HSI futures
// 1m, 5m, 30m, and 1h ATR SuperTrend. Those periods read the stored matrix.
// 1h is stored as 60 minutes. Daily, weekly, and monthly runs do not
// read those slots. By year / custom dates set From and To for every strategy.
// Entry ATR is shown only when the strategy has an `atrLength` param.

import { INTRADAY_ONLY, isHsiFutures, isIntradayTimeframe } from '../symbols.js';

const MATRIX = '只適用於恒指期貨 1m、5m、30m、1h 的 ATR SuperTrend。';

function on(reason = '') {
  return { enabled: true, hidden: false, reason };
}

function off(reason) {
  return { enabled: false, hidden: false, reason };
}

function hide(reason) {
  return { enabled: false, hidden: true, reason };
}

export function strategyTimeframes(strategy) {
  const listed = strategy?.capabilities?.timeframes;
  if (Array.isArray(listed) && listed.length) return listed.slice();
  return ['1d', '1w', '1mo'];
}

/** A timeframe the strategy does not list falls back to daily. */
export function supportedTimeframe(strategy, tf) {
  const allowed = strategyTimeframes(strategy);
  if (allowed.includes(tf)) return tf;
  return allowed.includes('1d') ? '1d' : allowed[0];
}

export function hasSession(strategy) {
  return Boolean(strategy?.capabilities?.session);
}

/**
 * Period button policy on top of the symbol lock.
 * `block` means a click must do nothing. A disabled 1m/5m button that is not
 * blocked still selects that period and locks the security to HSI futures.
 */
export function periodAvailability(strategy, symbol, timeframeId) {
  const intraday = isIntradayTimeframe(timeframeId);
  if (!strategyTimeframes(strategy).includes(timeframeId)) {
    return {
      disabled: true,
      block: true,
      reason: intraday
        ? '1m、5m、30m、1h 只有恒指期貨 ATR SuperTrend 的預計成績。'
        : '這個策略不支援此週期。',
    };
  }
  if (intraday && !isHsiFutures(symbol)) {
    return {
      disabled: true,
      block: false,
      reason: INTRADAY_ONLY,
    };
  }
  return { disabled: false, block: false, reason: '' };
}

/**
 * @param {object} strategy registry entry
 * @param {{ symbol?: string, timeframe?: string, exitTimeframe?: string, entryRule?: string }} ctx
 */
export function compositionSlots(strategy, ctx = {}) {
  const symbol = ctx.symbol || '';
  const timeframe = ctx.timeframe || '1d';
  const exitTimeframe = ctx.exitTimeframe || timeframe;
  const entryRule = ctx.entryRule || 'flip';
  const session = hasSession(strategy);
  // The stored minute matrix is ATR SuperTrend only. Another study can set
  // capabilities.session later without inheriting that lookup.
  const matrix = strategy?.id === 'atr-supertrend' && session && isHsiFutures(symbol) && isIntradayTimeframe(timeframe);
  const hasAtr = Boolean(strategy?.params?.some((p) => p.key === 'atrLength'));
  const splitExit = matrix && exitTimeframe !== timeframe;

  let hint;
  if (matrix) {
    hint = '選項只列出成績包內已計算的組合，成績包沒有的設定已鎖定。';
  } else if (session) {
    hint = '進出場規則、時鐘及點數成本屬恒指 Strategy Lab（恒指期貨 1m、5m、30m、1h）。';
  } else {
    hint = '進出場規則、時鐘及點數成本只適用於恒指期貨 ATR SuperTrend（恒指 Strategy Lab）。';
  }

  return {
    visible: true,
    matrix,
    hint,
    recipe: on('套用恒指期貨 ATR SuperTrend 組合。'),
    entry: matrix ? on('') : off(MATRIX),
    exitTf: matrix ? on('') : off(MATRIX),
    clock: !matrix ? off(MATRIX) : entryRule === 'flip' ? off('「任何轉向」不使用時鐘。') : on(''),
    exitRule: matrix ? on('') : off(MATRIX),
    confirm: off(matrix ? '成績包未有日線確認的結果，已鎖定為關閉。' : MATRIX),
    session: on(''),
    entryAtr: hasAtr ? on(matrix ? '成績包只有 ATR 10 至 14。' : '') : hide('這個策略沒有 ATR 長度。'),
    exitAtr: !hasAtr
      ? hide('這個策略沒有 ATR 長度。')
      : splitExit
        ? on('成績包只有 ATR 10 至 14。')
        : off(matrix ? '進出場週期相同時，離場 ATR 與入場 ATR 一致。' : '只在恒指期貨進出場週期不同時使用。'),
    flatten: off(matrix ? '成績包全部在日市收市平倉，已鎖定為開啟。' : MATRIX),
    study: matrix ? off('成績包固定倍數 2.5、EMA 平滑 2。') : on(''),
    cost: matrix
      ? on('')
      : off(isHsiFutures(symbol) ? '點數成本只適用於恒指期貨 1m、5m、30m、1h。' : '點數成本只適用於恒指期貨。日線策略使用佣金及滑價。'),
  };
}
