// Donchian channel breakout. A close above the highest high of the previous `entry` bars goes long and is
// held until a close below the lowest low of the previous `exit` bars. Shorts mirror it. The channel
// excludes the current bar, so a bar cannot break its own high.

import { donchian } from '../engine/indicators.js';
import { CHART } from '../chart-style.js';

export default {
  id: 'donchian-breakout',
  name: 'Donchian Breakout',
  short: 'Donchian',
  zh: '通道突破',
  summary: '收市價突破過去 N 根最高位時買入，跌穿較短通道的最低位時離場。經典的突破跟勢法。',
  tags: ['趨勢', '突破'],
  notes: {
    entry: '收市價高於之前 N 根的最高位（不包括當根）。沽空為低於最低位。',
    exit: '好倉在收市價跌穿之前 M 根的最低位時離場；淡倉相反。',
    caution: '勝率通常偏低，靠少數大波幅交易。假突破會連續虧損。',
  },
  presets: [
    { id: 's2', label: '55 / 20', params: {} },
    { id: 's1', label: '20 / 10', params: { entry: 20, exit: 10 } },
    { id: 'long', label: '100 / 50', params: { entry: 100, exit: 50 } },
  ],
  sensitivity: {
    x: { key: 'entry', values: [20, 40, 55, 80, 100] },
    y: { key: 'exit', values: [10, 15, 20, 30, 50] },
    valid: (p) => p.exit <= p.entry,
  },
  capabilities: { timeframes: ['1d', '1w', '1mo'], session: false },
  params: [
    { key: 'entry', label: '入場通道 N', type: 'number', default: 55, min: 2, max: 300, step: 1 },
    { key: 'exit', label: '離場通道 M', type: 'number', default: 20, min: 1, max: 300, step: 1 },
  ],
  check: (p) => (p.exit <= p.entry ? '' : '離場通道不能長過入場通道。'),
  run(bars, p) {
    const highs = bars.map((b) => b.high);
    const lows = bars.map((b) => b.low);
    const outer = donchian(highs, lows, p.entry);
    const inner = donchian(highs, lows, p.exit);
    const usable = p.exit <= p.entry;
    let side = 0;
    return {
      target: bars.map((b, i) => {
        if (!usable || outer.upper[i] == null) return null;
        if (side === 1 && b.close < inner.lower[i]) side = 0;
        else if (side === -1 && b.close > inner.upper[i]) side = 0;
        if (b.close > outer.upper[i]) side = 1;
        else if (b.close < outer.lower[i]) side = -1;
        return side;
      }),
      overlays: [
        { name: `${p.entry} 根高位`, color: CHART.study1, values: outer.upper },
        { name: `${p.entry} 根低位`, color: CHART.study1, values: outer.lower },
        { name: `${p.exit} 根高位`, color: CHART.study2, values: inner.upper, style: 'dashed' },
        { name: `${p.exit} 根低位`, color: CHART.study2, values: inner.lower, style: 'dashed' },
      ],
    };
  },
};
