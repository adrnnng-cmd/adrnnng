// RSI mean reversion. Buys when Wilder's RSI closes below `oversold` and leaves when it closes above `exit`.
// Shorts mirror it: sell above 100 - oversold, cover below 100 - exit. With a trend filter, longs need the
// close above the SMA and shorts need it below. The filter gates entries only.

import { rsi, sma } from '../engine/indicators.js';
import { CHART } from '../chart-style.js';

export default {
  id: 'rsi-reversion',
  name: 'RSI Reversion',
  short: 'RSI',
  zh: '超賣反彈',
  summary: '相對強弱指數 (RSI) 跌穿超賣水平時買入，回升至離場水平時沽出。可加長期均線作趨勢過濾。',
  tags: ['均值回歸'],
  notes: {
    entry: 'RSI 收市低於超賣水平；開啟過濾時，收市價另須高於長期 SMA。',
    exit: 'RSI 收市高於離場水平。沽空為對稱水平 (100 − 水平)。',
    caution: '急跌市會接飛刀。沒有止蝕，單宗虧損可以很大。',
  },
  presets: [
    { id: 'short', label: 'RSI 2 · 10 / 70', params: {} },
    { id: 'classic', label: 'RSI 14 · 30 / 55', params: { length: 14, oversold: 30, exit: 55, trend: 0 } },
    { id: 'raw', label: '無趨勢過濾', params: { trend: 0 } },
  ],
  sensitivity: {
    x: { key: 'oversold', values: [5, 10, 20, 30, 40] },
    y: { key: 'exit', values: [50, 55, 60, 70, 80] },
  },
  capabilities: { timeframes: ['1d', '1w', '1mo'], session: false },
  params: [
    { key: 'length', label: 'RSI 長度', type: 'number', default: 2, min: 2, max: 100, step: 1 },
    { key: 'oversold', label: '超賣水平', type: 'number', default: 10, min: 1, max: 49, step: 1 },
    { key: 'exit', label: '離場水平', type: 'number', default: 70, min: 40, max: 95, step: 1 },
    { key: 'trend', label: '趨勢過濾 SMA', type: 'number', default: 200, min: 0, max: 400, step: 1, help: '0 即關閉。' },
  ],
  check: (p) => (p.oversold < p.exit ? '' : '離場水平必須高於超賣水平。'),
  run(bars, p) {
    const closes = bars.map((b) => b.close);
    const value = rsi(closes, p.length);
    const trend = p.trend > 1 ? sma(closes, p.trend) : null;
    const usable = p.oversold < p.exit;
    let side = 0;
    return {
      target: bars.map((b, i) => {
        const v = value[i];
        if (!usable || v == null || (trend && trend[i] == null)) return null;
        if (side === 1 && v > p.exit) side = 0;
        else if (side === -1 && v < 100 - p.exit) side = 0;
        if (side === 0) {
          if (v < p.oversold && (!trend || b.close > trend[i])) side = 1;
          else if (v > 100 - p.oversold && (!trend || b.close < trend[i])) side = -1;
        }
        return side;
      }),
      overlays: trend ? [{ name: `SMA ${p.trend}`, color: CHART.study2, values: trend }] : [],
      panes: [{ name: `RSI ${p.length}`, series: [{ name: `RSI ${p.length}`, color: CHART.study1, values: value }], levels: [p.oversold, p.exit, 100 - p.oversold] }],
    };
  },
};
