// Two simple moving averages. Long while the fast one is above the slow one, short while below.
// Equal averages keep the previous position. If fast >= slow there is no signal at all.

import { sma } from '../engine/indicators.js';
import { CHART } from '../chart-style.js';

export default {
  id: 'sma-cross',
  name: 'SMA Cross',
  short: 'SMA',
  zh: '均線交叉',
  summary: '短期簡單移動平均線 (SMA) 高於長期線時持好倉，低於時離場或反手。最常用的趨勢基準。',
  tags: ['趨勢'],
  notes: {
    entry: '短線收市後高於長線，下一根開市買入。',
    exit: '短線收市後低於長線。容許沽空時反手，否則轉持現金。',
    caution: '訊號滯後，橫行市會反覆進出。',
  },
  presets: [
    { id: 'golden', label: '50 / 200', params: {} },
    { id: 'mid', label: '20 / 100', params: { fast: 20, slow: 100 } },
    { id: 'quick', label: '10 / 50', params: { fast: 10, slow: 50 } },
  ],
  sensitivity: {
    x: { key: 'fast', values: [10, 20, 50, 75, 100] },
    y: { key: 'slow', values: [50, 100, 150, 200, 250] },
    valid: (p) => p.fast < p.slow,
  },
  capabilities: { timeframes: ['1d', '1w', '1mo'], session: false },
  params: [
    { key: 'fast', label: '短線 SMA', type: 'number', default: 50, min: 2, max: 200, step: 1 },
    { key: 'slow', label: '長線 SMA', type: 'number', default: 200, min: 3, max: 400, step: 1 },
  ],
  check: (p) => (p.fast < p.slow ? '' : '短線 SMA 必須短於長線 SMA。'),
  run(bars, p) {
    const closes = bars.map((b) => b.close);
    const fast = sma(closes, p.fast);
    const slow = sma(closes, p.slow);
    const usable = p.fast < p.slow;
    return {
      target: bars.map((_, i) => {
        if (!usable || slow[i] == null || fast[i] === slow[i]) return null;
        return fast[i] > slow[i] ? 1 : -1;
      }),
      overlays: [
        { name: `SMA ${p.fast}`, color: CHART.study1, values: fast },
        { name: `SMA ${p.slow}`, color: CHART.study2, values: slow },
      ],
    };
  },
};
