// HTML and SVG for every panel under the charts. Pure: data in, string out. app.js puts it on the page.

import { esc } from '../../assets/js/chrome-html.js';
import { describe, drawdownEpisodes, histogram, rollingSharpe } from '../engine/analytics.js';
import { periodReturns } from '../engine/metrics.js';
import { CHART } from '../chart-style.js';
import { dayOf, int, isNum, money, pct, pctRaw, price, pts, ratio, reasonLabel, sideLabel, tone } from './format.js';
import { halves, rollingWindow, sideStats } from './report.js';

const td = (text, value) => `<td class="r ${value === undefined ? '' : tone(value)}">${text}</td>`;
const head = (first, ...rest) => `<thead><tr><th scope="col">${first}</th>${rest.map((h) => `<th scope="col" class="r">${h}</th>`).join('')}</tr></thead>`;
const row = (label, ...cells) => `<tr><th scope="row">${label}</th>${cells.join('')}</tr>`;
const empty = (text) => `<p class="empty-line">${esc(text)}</p>`;

const change = (points) => (points ? (v, d = 0) => pts(v, d) : (v, d = 1) => pct(v, d));

// ---------------------------------------------------------------- KPI strip
export function kpis(report) {
  const m = report.metrics;
  const b = report.benchmarkMetrics;
  const vs = (text) => (b ? `買入持有 ${text}` : '');
  let tiles;
  if (report.mode === 'lab') {
    tiles = [
      ['淨點數', 'Net points', pts(m.netPoints), `毛點數 ${pts(m.grossPoints)}`, m.netPoints],
      ['夏普比率', 'Sharpe', ratio(m.sharpe), '每日淨點數 × √252', m.sharpe],
      ['最大回撤', 'Max drawdown', pts(m.maxDrawdownPoints), '點數，由累計高位計', m.maxDrawdownPoints],
      ['交易', 'Trades', int(m.trades), `每日 ${ratio(m.tradesPerDay)} 宗`],
      ['每宗淨點', 'Avg net', pts(m.avgNetPoints, 1), `毛 ${pts(m.avgPoints, 1)}`, m.avgNetPoints],
      ['勝率', 'Win rate', pct(m.winRate, 1, false), '扣成本後屬估算上限'],
      ['利潤因子', 'Profit factor', ratio(m.profitFactor), '扣成本後屬近似值'],
      ['平均持倉', 'Avg hold', isNum(m.avgHoldMinutes) ? `${int(m.avgHoldMinutes)} 分鐘` : '—', '不持倉過夜'],
    ];
  } else if (report.points) {
    tiles = [
      ['淨點數', 'Net points', pts(m.points), vs(pts(b.points)), m.points],
      ['夏普比率', 'Sharpe', ratio(m.sharpe), vs(ratio(b.sharpe)), m.sharpe],
      ['最大回撤', 'Max drawdown', pts(m.maxDrawdownPoints), vs(pts(b.maxDrawdownPoints)), m.maxDrawdownPoints],
      ['交易', 'Trades', int(m.trades), '已平倉'],
      ['每宗平均', 'Avg trade', pts(m.avgTradePct, 1), '點數', m.avgTradePct],
      ['勝率', 'Win rate', pct(m.winRate, 1, false), ''],
      ['利潤因子', 'Profit factor', ratio(m.profitFactor), ''],
      ['持倉時間', 'Exposure', pct(m.exposure, 0, false), ''],
    ];
  } else {
    tiles = [
      ['總回報', 'Total return', pct(m.totalReturn), vs(pct(b.totalReturn)), m.totalReturn],
      ['年化回報', 'CAGR', pct(m.cagr), vs(pct(b.cagr)), m.cagr],
      ['夏普比率', 'Sharpe', ratio(m.sharpe), vs(ratio(b.sharpe)), m.sharpe],
      ['最大回撤', 'Max drawdown', pct(m.maxDrawdown), vs(pct(b.maxDrawdown)), m.maxDrawdown],
      ['勝率', 'Win rate', pct(m.winRate, 1, false), `${int(m.trades)} 宗已平倉`],
      ['利潤因子', 'Profit factor', ratio(m.profitFactor), '毛利 ÷ 毛損'],
      ['每宗平均', 'Avg trade', pctRaw(m.avgTradePct), '扣成本後', m.avgTradePct],
      ['持倉時間', 'Exposure', pct(m.exposure, 0, false), '持倉 K 線比例'],
    ];
  }
  return tiles
    .map(([zh, en, value, sub, t]) => `<div class="kpi"><dt>${zh} <span lang="en">${en}</span></dt><dd><b class="${t === undefined ? '' : tone(t)}">${value}</b>${sub ? `<small>${sub}</small>` : ''}</dd></div>`)
    .join('');
}

// ---------------------------------------------------------------- performance
export function performanceTable(report, currency) {
  const m = report.metrics;
  const b = report.benchmarkMetrics;
  if (report.mode === 'lab') {
    const d = describe(report.changes.values);
    return `${head('項目', '策略')}<tbody>
      ${row('毛點數 Gross', td(pts(m.grossPoints, 1), m.grossPoints))}
      ${row('成本 Costs', td(pts(m.netPoints - m.grossPoints, 1)))}
      ${row('淨點數 Net', td(pts(m.netPoints, 1), m.netPoints))}
      ${row('最大回撤 Max drawdown', td(pts(m.maxDrawdownPoints, 1), m.maxDrawdownPoints))}
      ${row('夏普比率 Sharpe', td(ratio(m.sharpe)))}
      ${row('交易日 Sessions', td(int(m.sessionDays)))}
      ${row('賺錢日比例 Winning days', td(pct(d?.positiveShare, 1, false)))}
      ${row('買入持有 Buy &amp; hold', '<td class="r muted">成績包未有</td>')}
    </tbody>`;
  }
  const line = (label, key, f, diff = true) => {
    const gap = m[key] - b[key];
    return row(label, td(f(m[key])), td(f(b[key])), td(diff && isNum(gap) ? f(gap) : '—', diff ? gap : undefined));
  };
  const cols = head('項目', '策略', '買入持有', '差額');
  if (report.points) {
    return `${cols}<tbody>
      ${line('淨點數 Net', 'points', (v) => pts(v, 1))}
      ${line('最大回撤 Max drawdown', 'maxDrawdownPoints', (v) => pts(v, 1))}
      ${line('夏普比率 Sharpe', 'sharpe', (v) => ratio(v))}
      ${line('持倉時間 Exposure', 'exposure', (v) => pct(v, 1, false), false)}
    </tbody>`;
  }
  return `${cols}<tbody>
    ${line(`期末資金${currency ? ` (${currency})` : ''}`, 'endEquity', (v) => money(v))}
    ${line('總回報 Total return', 'totalReturn', (v) => pct(v))}
    ${line('年化回報 CAGR', 'cagr', (v) => pct(v, 2))}
    ${line('年化波幅 Volatility', 'volatility', (v) => pct(v, 1, false), false)}
    ${line('夏普比率 Sharpe', 'sharpe', (v) => ratio(v))}
    ${line('索提諾比率 Sortino', 'sortino', (v) => ratio(v))}
    ${line('最大回撤 Max drawdown', 'maxDrawdown', (v) => pct(v))}
    ${line('卡瑪比率 Calmar', 'calmar', (v) => ratio(v))}
    ${line('最長回撤 (日)', 'longestDrawdownDays', (v) => int(v), false)}
    ${row('Beta / 相關系數', td(`${ratio(m.beta)} / ${ratio(m.correlation)}`), td('1.00 / 1.00'), td('—'))}
  </tbody>`;
}

export function tradeStatsTable(trades, { points, currency }) {
  const s = sideStats(trades, { points });
  const sides = [s.long, s.short, s.total];
  const line = (label, key, f, colour = false) => row(label, ...sides.map((x) => td(f(x[key]), colour ? x[key] : undefined)));
  const each = points ? (v) => pts(v, 1) : (v) => pctRaw(v);
  return `${head('已平倉交易', '好倉 Long', '淡倉 Short', '合計')}<tbody>
    ${line('宗數', 'trades', int)}
    ${line(points ? '淨點數' : '盈虧 P&amp;L', 'pnl', points ? (v) => pts(v, 1) : (v) => money(v, currency), true)}
    ${line('勝率 Win rate', 'winRate', (v) => pct(v, 1, false))}
    ${line('利潤因子 Profit factor', 'profitFactor', (v) => ratio(v))}
    ${line('平均', 'avg', each, true)}
    ${line('平均賺', 'avgWin', each)}
    ${line('平均蝕', 'avgLoss', each)}
    ${line('最佳', 'best', each)}
    ${line('最差', 'worst', each)}
    ${line('平均持倉 K 線', 'avgBars', (v) => ratio(v, 1))}
  </tbody>`;
}

const MONTHS = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];

function heatColour(v, scale) {
  if (!isNum(v)) return 'transparent';
  const a = (Math.min(1, Math.abs(v) / scale) * 0.5 + 0.06).toFixed(3);
  return v >= 0 ? `rgba(11,138,62,${a})` : `rgba(208,24,42,${a})`;
}

export function heatmap(report, which = 'strategy') {
  const series = which === 'bh' && report.benchmark ? report.benchmark : report.equity;
  const { months, years } = periodReturns(report.times, series, { absolute: report.points });
  if (!months.length) return empty('所選範圍沒有月份。');
  const f = change(report.points);
  const short = (v) => (!isNum(v) ? '—' : report.points ? pts(v, 0, false) : pct(v, 1, false).replace('%', ''));
  // The floor keeps a quiet run pale instead of stretching a 0.2% year to full colour.
  const scaleOf = (list, floor) => {
    const a = list.map((x) => Math.abs(x.ret)).filter(Number.isFinite).sort((x, y) => x - y);
    return Math.max(floor, a[Math.floor((a.length - 1) * 0.9)] || 0);
  };
  const monthScale = scaleOf(months, report.points ? 200 : 0.04);
  const yearScale = scaleOf(years, report.points ? 600 : 0.12);
  const byYear = new Map(years.map((y) => [y.year, { total: y.ret, cells: new Array(12).fill(undefined) }]));
  for (const m of months) byYear.get(m.year).cells[m.month] = m.ret;
  return `<table class="heat"><thead><tr><th scope="col">年</th>${MONTHS.map((m) => `<th scope="col">${m}</th>`).join('')}<th scope="col">全年</th></tr></thead><tbody>${[...byYear.entries()].reverse()
    .map(([year, r]) => `<tr><th scope="row">${year}</th>${r.cells
      .map((v, i) => (v === undefined
        ? '<td class="none"></td>'
        : `<td${Math.abs(v) < 1e-12 ? ' class="flat"' : ` style="background:${heatColour(v, monthScale)}"`} title="${year} 年 ${MONTHS[i]}：${f(v, report.points ? 1 : 2)}">${short(v)}</td>`))
      .join('')}<td class="yr" style="background:${heatColour(r.total, yearScale)}">${short(r.total)}</td></tr>`)
    .join('')}</tbody></table>`;
}

export function annualTable(report) {
  const f = change(report.points);
  const { years } = periodReturns(report.times, report.equity, { absolute: report.points });
  const bench = periodReturns(report.times, report.benchmark, { absolute: report.points }).years;
  return `${head('年份', '策略', '買入持有', '差額')}<tbody>${years.map((y, i) => {
    const b = bench[i]?.ret;
    const gap = isNum(y.ret) && isNum(b) ? y.ret - b : null;
    return `<tr data-year="${y.year}"><th scope="row"><button type="button" class="linkish">${y.year}</button></th>${td(f(y.ret), y.ret)}${td(f(b), b)}${td(f(gap), gap)}</tr>`;
  }).reverse().join('')}</tbody>`;
}

const labCols = (first) => head(first, '交易', '勝率*', '毛點數', '淨點數', '每宗淨點');
const labCells = (r) => [td(int(r.trades)), td(pct(r.winRate, 1, false)), td(pts(r.grossPoints), r.grossPoints), td(pts(r.netPoints), r.netPoints), td(pts(r.avgNetPoints, 1), r.avgNetPoints)].join('');

export function labYearTable(view) {
  return `${labCols('年份')}<tbody>${view.byYear.map((r) => `<tr data-year="${r.year}"><th scope="row"><button type="button" class="linkish">${r.year}</button></th>${labCells(r)}</tr>`).reverse().join('')}</tbody>`;
}

export function labHourTable(view) {
  if (!view.byEntryHour.length) return '';
  return `${labCols('入場時段')}<tbody>${view.byEntryHour.map((r) => `<tr><th scope="row">${String(r.hour).padStart(2, '0')}:00</th>${labCells(r)}</tr>`).join('')}</tbody>`;
}

// ---------------------------------------------------------------- small SVG charts
const PAD = { l: 48, r: 8, t: 8, b: 22 };

function frame(width, height, ticksY, ticksX, body, label) {
  return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(label)}">${ticksY
    .map((t) => `<line x1="${PAD.l}" x2="${width - PAD.r}" y1="${t.y}" y2="${t.y}" class="${t.zero ? 'zero' : 'grid'}"/><text x="${PAD.l - 6}" y="${t.y + 4}" text-anchor="end">${t.text}</text>`)
    .join('')}${ticksX.map((t) => `<text x="${t.x}" y="${height - 6}" text-anchor="${t.anchor || 'middle'}">${t.text}</text>`).join('')}${body}</svg>`;
}

export function histogramSvg(report, width) {
  const bins = histogram(report.changes.values.filter((v) => v !== 0));
  if (!bins.length) return empty('數據不足。');
  const height = 190;
  const f = change(report.points);
  const max = Math.max(...bins.map((b) => b.count));
  const w = (width - PAD.l - PAD.r) / bins.length;
  const y = (v) => PAD.t + (1 - v / max) * (height - PAD.t - PAD.b);
  const bars = bins.map((b, i) => {
    const mid = (b.from + b.to) / 2;
    const fill = Math.abs(mid) < (b.to - b.from) / 4 ? CHART.bh : mid > 0 ? CHART.up : CHART.down;
    return `<rect x="${(PAD.l + i * w + 0.5).toFixed(1)}" y="${y(b.count).toFixed(1)}" width="${Math.max(1, w - 1).toFixed(1)}" height="${(y(0) - y(b.count)).toFixed(1)}" fill="${fill}"><title>${i ? f(b.from, report.points ? 0 : 2) : '更低'} 至 ${i < bins.length - 1 ? f(b.to, report.points ? 0 : 2) : '更高'}：${b.count} 次</title></rect>`;
  }).join('');
  return frame(width, height, [{ y: y(max), text: int(max) }, { y: y(max / 2), text: int(max / 2) }, { y: y(0), text: '0', zero: true }],
    [{ x: PAD.l, text: f(bins[0].from), anchor: 'start' }, { x: PAD.l + (width - PAD.l - PAD.r) / 2, text: '0' }, { x: width - PAD.r, text: f(bins.at(-1).to), anchor: 'end' }], bars, '每根 K 線變動分佈');
}

export function rollingSvg(report, width) {
  const window = rollingWindow(report);
  if (!window) return empty('範圍太短，未能計算滾動夏普比率。');
  const values = rollingSharpe(report.changes.values, window, report.periodsPerYear, report.riskFreePerBar);
  const shown = values.filter((v) => v != null);
  if (!shown.length) return empty('期內沒有變動，未能計算滾動夏普比率。');
  const height = 190;
  const lo = Math.min(-0.5, ...shown);
  const hi = Math.max(0.5, ...shown);
  const first = window - 1;
  const span = Math.max(1, values.length - 1 - first);
  const x = (i) => PAD.l + ((i - first) / span) * (width - PAD.l - PAD.r);
  const y = (v) => PAD.t + ((hi - v) / (hi - lo)) * (height - PAD.t - PAD.b);
  const step = Math.max(1, Math.floor(span / 900));
  let path = '';
  let pen = 'M';
  for (let i = first; i < values.length; i += step) {
    if (values[i] == null) { pen = 'M'; continue; }
    path += `${pen}${x(i).toFixed(1)},${y(values[i]).toFixed(1)}`;
    pen = 'L';
  }
  const t = report.changes.times;
  const ticks = [{ y: y(hi), text: ratio(hi, 1) }, { y: y(0), text: '0', zero: true }, { y: y(lo), text: ratio(lo, 1) }];
  return frame(width, height, ticks, [{ x: PAD.l, text: dayOf(t[first]), anchor: 'start' }, { x: width - PAD.r, text: dayOf(t.at(-1)), anchor: 'end' }],
    `<path d="${path}" fill="none" stroke="${CHART.accent}" stroke-width="1.5"/>`, '滾動夏普比率');
}

export function tradeBarsSvg(trades, points, width) {
  if (!trades.length) return empty('範圍內沒有已平倉交易。');
  const height = 170;
  const value = (t) => (points ? t.pnl : t.returnPct);
  const label = points ? (v) => pts(v, 1) : (v) => pctRaw(v, 1);
  const vals = trades.map(value);
  const hi = Math.max(0, ...vals) || 1;
  const lo = Math.min(0, ...vals);
  const y = (v) => PAD.t + ((hi - v) / (hi - lo)) * (height - PAD.t - PAD.b);
  const step = (width - PAD.l - PAD.r) / trades.length;
  const bw = Math.max(1, Math.min(18, step * 0.72));
  const bars = trades.map((t, i) => {
    const v = vals[i];
    return `<rect data-trade="${i}" x="${(PAD.l + i * step + (step - bw) / 2).toFixed(1)}" y="${y(Math.max(0, v)).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, Math.abs(y(v) - y(0))).toFixed(1)}" fill="${v >= 0 ? CHART.up : CHART.down}"><title>#${i + 1} ${sideLabel(t.side)} ${t.entryTime} → ${t.exitTime}：${label(v)}</title></rect>`;
  }).join('');
  const ticks = [{ y: y(hi), text: label(hi) }, { y: y(0), text: '0', zero: true }];
  if (lo < 0) ticks.push({ y: y(lo), text: label(lo) });
  return frame(width, height, ticks, [{ x: PAD.l, text: '第 1 宗', anchor: 'start' }, { x: width - PAD.r, text: `第 ${trades.length} 宗`, anchor: 'end' }], bars, '每宗交易回報');
}

// ---------------------------------------------------------------- risk
export function distributionTable(report) {
  const d = describe(report.changes.values);
  if (!d) return '';
  const f = (v) => change(report.points)(v, report.points ? 1 : 2);
  return `<tbody>
    ${row('平均 Mean', td(change(report.points)(d.mean, report.points ? 1 : 3)))}
    ${row('標準差 Std', td(report.points ? pts(d.std, 1, false) : pct(d.std, 2, false)))}
    ${row('偏度 Skew', td(ratio(d.skew)))}
    ${row('超額峰度 Excess kurtosis', td(ratio(d.excessKurtosis)))}
    ${row('風險值 VaR 95%', td(f(d.var95)))}
    ${row('預期虧損 ES 95%', td(f(d.es95)))}
    ${row('最佳 / 最差', td(`${f(d.best)} / ${f(d.worst)}`))}
    ${row('零變動比例', td(pct(d.flatShare, 1, false)))}
  </tbody>`;
}

export function drawdownTable(report) {
  const f = change(report.points);
  const list = drawdownEpisodes(report.times, report.equity, { absolute: report.points });
  if (!list.length) return `<tbody><tr><td>${empty('期內沒有回撤。')}</td></tr></tbody>`;
  return `${head('開始', '低位', '回復', '深度', '日數')}<tbody>${list
    .map((d) => `<tr><th scope="row">${dayOf(d.start)}</th>${td(dayOf(d.trough))}${td(d.recovery ? dayOf(d.recovery) : '未回復')}${td(f(d.depth), d.depth)}${td(int(d.days))}</tr>`)
    .join('')}</tbody>`;
}

export function halvesTable(report) {
  const parts = halves(report);
  if (!parts.length) return `<tbody><tr><td>${empty('範圍太短，不作前後段比較。')}</td></tr></tbody>`;
  const f = change(report.points);
  return `${head('時段', report.points ? '淨點數' : '回報', 'Sharpe', '最大回撤')}<tbody>${parts
    .map((p, i) => `<tr><th scope="row">${i ? '後半' : '前半'} <small>${dayOf(p.from)} → ${dayOf(p.to)}</small></th>${td(f(p.change), p.change)}${td(ratio(p.sharpe))}${td(f(p.maxDrawdown), p.maxDrawdown)}</tr>`)
    .join('')}</tbody>`;
}

// ---------------------------------------------------------------- robustness
/** @param grid { corner, cols: [label], rows: [{ label, cells: [{ sharpe, text, title, current } | null] }] } */
export function robustnessTable({ corner, cols, rows }) {
  const cell = (c, r, k) => {
    if (!c) return '<td class="none">不適用</td>';
    if (c.pending) return '<td class="wait">…</td>';
    return `<td style="background:${heatColour(c.sharpe, 1.5)}"><button type="button" data-row="${r}" data-col="${k}"${c.current ? ' aria-current="true"' : ''} title="${esc(c.title)}"><b>${ratio(c.sharpe)}</b><small>${c.text}</small></button></td>`;
  };
  return `<table class="grid"><thead><tr><th scope="col">${corner}</th>${cols.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows
    .map((r, i) => `<tr><th scope="row">${esc(r.label)}</th>${r.cells.map((c, k) => cell(c, i, k)).join('')}</tr>`)
    .join('')}</tbody></table>`;
}

// ---------------------------------------------------------------- trades
export function tradesTable(all, { points, currency }) {
  if (!all.length) return '<tbody><tr><td class="empty-line">範圍內沒有交易。</td></tr></tbody>';
  const cols = `<th scope="col">#</th><th scope="col">方向</th><th scope="col">入場</th><th scope="col" class="r">價格</th><th scope="col">離場</th><th scope="col" class="r">價格</th><th scope="col" class="r">K 線</th><th scope="col" class="r">${points ? '淨點數' : '回報'}</th>${points ? '' : '<th scope="col" class="r">盈虧</th>'}<th scope="col">離場原因</th>`;
  return `<thead><tr>${cols}</tr></thead><tbody>${all
    .map((t, i) => `<tr data-trade="${i}" class="${t.open ? 'open' : ''}"><td><button type="button" class="linkish" aria-label="第 ${i + 1} 宗，在走勢圖顯示">${i + 1}</button></td><td class="side ${t.side}">${sideLabel(t.side)}</td><td>${t.entryTime}</td><td class="r">${price(t.entryPrice)}</td><td>${t.open ? '持倉中' : t.exitTime}</td><td class="r">${price(t.exitPrice)}</td>${td(int(t.bars))}${points ? td(pts(t.pnl, 1), t.pnl) : `${td(pctRaw(t.returnPct), t.returnPct)}${td(money(t.pnl, currency), t.pnl)}`}<td>${esc(reasonLabel(t.reason))}</td></tr>`)
    .join('')}</tbody>`;
}

// ---------------------------------------------------------------- data status
export function dataStatus(items) {
  return items.map(([label, value, warn]) => `<li class="${warn ? 'warn' : ''}"><span>${label}</span> ${esc(value)}</li>`).join('');
}
