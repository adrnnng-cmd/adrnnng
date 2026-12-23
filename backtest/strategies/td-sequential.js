// Tom DeMark's TD Sequential: Setup (9) and Countdown (13).
//
// Setup     A buy setup is `setupLength` consecutive closes below the close `lookback` bars earlier,
//           started by a bearish price flip (prior bar closed above the close lookback+1 bars back).
//           Sell setups mirror this. Perfection: a buy 9 is perfected when the low of bar 8 or 9 is
//           at or below the lows of bars 6 and 7 (sell: highs at or above).
// Countdown Starts on the bar that completes a setup (that bar may count). Buy countdown counts
//           closes at or below the low two bars earlier; bars need not be consecutive. Bar 13 must
//           also have a low at or below the close of countdown bar 8, otherwise it is deferred ("+")
//           until a bar qualifies. A buy countdown is cancelled when a sell setup completes or when
//           price closes above TDST resistance (the highest high of the buy setup). Optional
//           recycling restarts the countdown when a new same-direction setup completes.

export function tdSequential(bars, opts = {}) {
  const lookback = opts.lookback ?? 4;
  const setupLength = opts.setupLength ?? 9;
  const cdLength = opts.countdownLength ?? 13;
  const cdLookback = opts.countdownLookback ?? 2;
  const requireFlip = opts.requireFlip ?? true;
  const cancelOnTdst = opts.cancelOnTdst ?? true;
  const recycle = opts.recycle ?? false;

  const n = bars.length;
  const c = bars.map((b) => b.close);
  const h = bars.map((b) => b.high);
  const l = bars.map((b) => b.low);
  const mk = (v) => new Array(n).fill(v);
  const out = {
    buySetup: mk(0),
    sellSetup: mk(0),
    buySetupDone: mk(false),
    sellSetupDone: mk(false),
    buyPerfect: mk(false),
    sellPerfect: mk(false),
    buyCountdown: mk(0),
    sellCountdown: mk(0),
    buy13: mk(false),
    sell13: mk(false),
    buyDeferred: mk(false),
    sellDeferred: mk(false),
    tdstResistance: mk(null),
    tdstSupport: mk(null),
  };

  let bs = 0;
  let ss = 0;
  const cd = {
    buy: { active: false, count: 0, close8: null, tdst: null },
    sell: { active: false, count: 0, close8: null, tdst: null },
  };
  let res = null;
  let sup = null;

  for (let i = lookback; i < n; i++) {
    const prevFlipBuy = i - 1 - lookback >= 0 && c[i - 1] > c[i - 1 - lookback];
    const prevFlipSell = i - 1 - lookback >= 0 && c[i - 1] < c[i - 1 - lookback];

    if (c[i] < c[i - lookback]) bs = bs > 0 ? bs + 1 : !requireFlip || prevFlipBuy ? 1 : 0;
    else bs = 0;
    if (c[i] > c[i - lookback]) ss = ss > 0 ? ss + 1 : !requireFlip || prevFlipSell ? 1 : 0;
    else ss = 0;
    out.buySetup[i] = bs;
    out.sellSetup[i] = ss;

    if (bs === setupLength) {
      out.buySetupDone[i] = true;
      const a = Math.min(l[i - 3], l[i - 2]);
      out.buyPerfect[i] = l[i] <= a || l[i - 1] <= a;
      res = Math.max(...h.slice(i - setupLength + 1, i + 1));
      startCountdown(cd.buy, res);
      cd.sell.active = false;
    }
    if (ss === setupLength) {
      out.sellSetupDone[i] = true;
      const a = Math.max(h[i - 3], h[i - 2]);
      out.sellPerfect[i] = h[i] >= a || h[i - 1] >= a;
      sup = Math.min(...l.slice(i - setupLength + 1, i + 1));
      startCountdown(cd.sell, sup);
      cd.buy.active = false;
    }
    out.tdstResistance[i] = res;
    out.tdstSupport[i] = sup;

    step(cd.buy, i, 1);
    step(cd.sell, i, -1);
  }
  return out;

  function startCountdown(state, tdst) {
    if (state.active && !recycle) return;
    state.active = true;
    state.count = 0;
    state.close8 = null;
    state.tdst = tdst;
  }

  function step(state, i, dir) {
    if (!state.active || i < cdLookback) return;
    if (cancelOnTdst && (dir === 1 ? c[i] > state.tdst : c[i] < state.tdst)) {
      state.active = false;
      return;
    }
    const qualifies = dir === 1 ? c[i] <= l[i - cdLookback] : c[i] >= h[i - cdLookback];
    if (!qualifies) return;
    if (state.count < cdLength - 1) {
      state.count++;
      if (state.count === 8) state.close8 = c[i];
      (dir === 1 ? out.buyCountdown : out.sellCountdown)[i] = state.count;
      return;
    }
    const ok = state.close8 == null || (dir === 1 ? l[i] <= state.close8 : h[i] >= state.close8);
    if (ok) {
      state.count = cdLength;
      (dir === 1 ? out.buyCountdown : out.sellCountdown)[i] = cdLength;
      (dir === 1 ? out.buy13 : out.sell13)[i] = true;
      state.active = false;
    } else {
      (dir === 1 ? out.buyDeferred : out.sellDeferred)[i] = true;
    }
  }
}

// Dark enough to read on the white chart. Unperfected setups and counts are lighter.
const UP = '#0b8a3e';
const DOWN = '#d0182a';
const UP_SOFT = '#5fa87c';
const DOWN_SOFT = '#d9808a';
const CD_BUY = '#0e6f86';
const CD_SELL = '#8a2f7a';

export default {
  id: 'td-sequential',
  name: 'TD Sequential',
  short: 'TD 9 / 13',
  zh: '德馬克九轉序列',
  summary: '德馬克 (DeMark) 衰竭計數：買入序列 Setup 9 或 Countdown 13 完成時買入，賣方序列完成時離場或反手。',
  tags: ['DeMark', '逆勢'],
  notes: {
    entry: '連續 9 根收市價低於 4 根之前的收市價，完成買入 Setup 9；其後再數滿 13 次，完成 Countdown 13。',
    exit: '相反方向的 Setup 9 或 Countdown 13。容許沽空時反手，否則轉持現金。',
    caution: '逆勢方法。單邊趨勢中會太早入場，而且沒有內置止蝕。',
  },
  presets: [
    { id: 'classic', label: '經典 9', params: {} },
    { id: 'perfect', label: '完美 9', params: { perfectOnly: true } },
    { id: 'countdown', label: 'Countdown 13', params: { entry: 'countdown13' } },
  ],
  sensitivity: {
    x: { key: 'setupLength', values: [7, 8, 9, 10, 11] },
    y: { key: 'lookback', values: [2, 3, 4, 5, 6] },
  },
  capabilities: {
    timeframes: ['1d', '1w', '1mo'],
    session: false,
  },
  params: [
    {
      key: 'entry',
      label: '訊號',
      type: 'select',
      default: 'setup9',
      options: [
        { value: 'setup9', label: 'Setup 9' },
        { value: 'countdown13', label: 'Countdown 13' },
        { value: 'either', label: 'Setup 9 或 Countdown 13' },
      ],
    },
    { key: 'lookback', label: '比較根數', type: 'number', default: 4, min: 1, max: 10, step: 1, help: 'Setup 每根收市價與多少根之前比較。' },
    { key: 'setupLength', label: 'Setup 長度', type: 'number', default: 9, min: 3, max: 15, step: 1 },
    { key: 'countdownLength', label: 'Countdown 長度', type: 'number', default: 13, min: 5, max: 21, step: 1 },
    { key: 'perfectOnly', label: '只用完美 9 (perfected)', type: 'boolean', default: false, help: '第 8 或 9 根必須觸及第 6、7 根的低位（賣方為高位）。' },
    { key: 'cancelOnTdst', label: '突破 TDST 時取消 Countdown', type: 'boolean', default: true },
    { key: 'recycle', label: '新 Setup 出現時重數 Countdown', type: 'boolean', default: false },
  ],
  run(bars, p) {
    const td = tdSequential(bars, p);
    const n = bars.length;
    const target = new Array(n).fill(null);
    const useSetup = p.entry === 'setup9' || p.entry === 'either';
    const useCd = p.entry === 'countdown13' || p.entry === 'either';
    const markers = [];
    for (let i = 0; i < n; i++) {
      const buy9 = td.buySetupDone[i] && (!p.perfectOnly || td.buyPerfect[i]);
      const sell9 = td.sellSetupDone[i] && (!p.perfectOnly || td.sellPerfect[i]);
      const buy = (useSetup && buy9) || (useCd && td.buy13[i]);
      const sell = (useSetup && sell9) || (useCd && td.sell13[i]);
      if (buy && !sell) target[i] = 1;
      else if (sell && !buy) target[i] = -1;

      if (td.buySetupDone[i]) markers.push({ index: i, position: 'below', text: '9', color: td.buyPerfect[i] ? UP : UP_SOFT, kind: 'setup' });
      if (td.sellSetupDone[i]) markers.push({ index: i, position: 'above', text: '9', color: td.sellPerfect[i] ? DOWN : DOWN_SOFT, kind: 'setup' });
      if (td.buy13[i]) markers.push({ index: i, position: 'below', text: '13', color: CD_BUY, kind: 'countdown', shape: 'arrowUp' });
      if (td.sell13[i]) markers.push({ index: i, position: 'above', text: '13', color: CD_SELL, kind: 'countdown', shape: 'arrowDown' });
      if (td.buyDeferred[i]) markers.push({ index: i, position: 'below', text: '+', color: CD_BUY, kind: 'count' });
      if (td.sellDeferred[i]) markers.push({ index: i, position: 'above', text: '+', color: CD_SELL, kind: 'count' });
      if (td.buySetup[i] > 0 && td.buySetup[i] < (p.setupLength ?? 9)) markers.push({ index: i, position: 'below', text: String(td.buySetup[i]), color: UP_SOFT, kind: 'count' });
      if (td.sellSetup[i] > 0 && td.sellSetup[i] < (p.setupLength ?? 9)) markers.push({ index: i, position: 'above', text: String(td.sellSetup[i]), color: DOWN_SOFT, kind: 'count' });
    }
    return {
      target,
      markers,
      overlays: [
        { name: 'TDST 阻力', color: DOWN_SOFT, values: td.tdstResistance, style: 'dashed' },
        { name: 'TDST 支持', color: UP_SOFT, values: td.tdstSupport, style: 'dashed' },
      ],
      td,
    };
  },
};
