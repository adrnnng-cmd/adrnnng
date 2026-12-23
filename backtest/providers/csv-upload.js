// Bring-your-own data: a CSV the user picks locally. Nothing is uploaded anywhere; the file is
// read in the browser. Needs date, open, high, low, close columns (volume/dividend optional).

import { parseCsv } from '../engine/bars.js';

export default {
  id: 'csv',
  name: '自備 CSV 檔案',
  kind: 'file',
  description: 'Read a local CSV (date, open, high, low, close[, volume, dividend]) in the browser. Nothing leaves your device.',

  async load(file) {
    const text = await file.text();
    const bars = parseCsv(text, { daily: true });
    if (bars.length < 30) throw new Error(`${file.name}: 最少需要 30 列數據，現有 ${bars.length} 列`);
    const symbol = file.name.replace(/\.[^.]+$/, '').toUpperCase().slice(0, 24) || 'CSV';
    return {
      symbol,
      name: file.name,
      currency: '',
      exchange: '',
      bars,
      hasDividends: bars.some((b) => b.dividend > 0),
      source: { name: '自備檔案', note: '只在瀏覽器內讀取，本站沒有核實。', asOf: bars[bars.length - 1].time },
      sample: false,
      userSupplied: true,
    };
  },
};
