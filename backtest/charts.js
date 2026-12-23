// Chart rendering for the Backtest page (TradingView Lightweight Charts, vendored).
// Price, equity and drawdown are three charts. When they draw the same bars their time ranges and
// crosshairs move together. A stored HSI overlay draws intraday candles over daily curves, so there
// the price chart scrolls on its own.

import {
  createChart,
  CandlestickSeries,
  LineSeries,
  AreaSeries,
  HistogramSeries,
  BaselineSeries,
  createSeriesMarkers,
  LineStyle,
  PriceScaleMode,
  CrosshairMode,
} from '/assets/vendor/lightweight-charts.mjs';
import {
  CHART as C,
  buyHoldLineOptions,
  candleSeriesOptions,
  drawdownSeriesOptions,
  strategyAreaOptions,
  supertrendLabel,
} from './chart-style.js';
import { pct, price as fmtPrice, pts } from './ui/format.js';

const RECENT_BARS = 400;
/** Below this many pixels per trade the labels overlap, so markers go unlabelled; the trade table has the numbers. */
const LABEL_PX_PER_TRADE = 24;

function baseOptions() {
  return {
    autoSize: true,
    layout: {
      background: { type: 'solid', color: 'transparent' },
      textColor: C.text,
      fontFamily: "'IBM Plex Mono', ui-monospace, monospace",
      fontSize: 12,
      attributionLogo: true,
      panes: { separatorColor: C.border, separatorHoverColor: 'rgba(17,17,17,0.2)' },
    },
    grid: { vertLines: { color: C.grid }, horzLines: { color: C.grid } },
    // A shared minimum width keeps the three plots the same width, so one date sits on one vertical line.
    rightPriceScale: { borderColor: C.border, minimumWidth: 68, scaleMargins: { top: 0.1, bottom: 0.08 } },
    timeScale: { borderColor: C.border, rightOffset: 4, minBarSpacing: 0.02 },
    crosshair: {
      mode: CrosshairMode.Normal,
      vertLine: { color: 'rgba(17,17,17,0.4)', labelBackgroundColor: '#111111' },
      horzLine: { color: 'rgba(17,17,17,0.28)', labelBackgroundColor: '#111111' },
    },
    localization: { locale: 'zh-HK', dateFormat: 'yyyy-MM-dd', priceFormatter: axis },
    handleScroll: { vertTouchDrag: false },
  };
}

function axis(p) {
  const a = Math.abs(p);
  if (a >= 1e6) return `${(p / 1e6).toFixed(2)}M`;
  if (a >= 1e5) return `${(p / 1e3).toFixed(0)}k`;
  if (a >= 100) return p.toFixed(0);
  if (a < 1e-9) return '0';
  if (a >= 1) return p.toFixed(2);
  return p.toPrecision(3);
}

/** Daily stays a business-day string. Intraday wall-clock is drawn as labelled, so 09:15 reads 09:15. */
function chartTime(t) {
  const s = String(t);
  if (s.length <= 10) return s;
  const ms = Date.parse(s.endsWith('Z') ? s : `${s}Z`);
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : s;
}

const timeKey = (t) => (t && typeof t === 'object' ? `${t.year}-${String(t.month).padStart(2, '0')}-${String(t.day).padStart(2, '0')}` : t);
const timeLabel = (t) => (typeof t === 'number' ? new Date(t * 1000).toISOString().slice(0, 16).replace('T', ' ') : String(t));

const points = (times, values, from = 0) =>
  times.map((time, i) => {
    const value = values[from + i];
    return value == null || !Number.isFinite(value) ? { time } : { time, value };
  });

/**
 * A line with real gaps. The library joins the points on both sides of a missing value, so the last
 * point before a gap (or before a change of colour) draws its outgoing segment transparent.
 * @param rows [{ time, value, color? }], value null for a gap
 */
function brokenLine(rows) {
  const out = [];
  rows.forEach((r, i) => {
    if (r.value == null || !Number.isFinite(r.value)) return;
    const next = rows[i + 1];
    const joined = !next || (next.value != null && next.color === r.color);
    out.push({ time: r.time, value: r.value, ...(joined ? (r.color ? { color: r.color } : {}) : { color: 'transparent' }) });
  });
  return out;
}

const byTime = (a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0);

export class BacktestCharts {
  /** @param els { price, equity, drawdown } containers, @param legends the same keys, one text element each */
  constructor(els, legends) {
    this.names = ['price', 'equity', 'drawdown'];
    this.charts = Object.fromEntries(this.names.map((n) => [n, createChart(els[n], baseOptions())]));
    this.legends = legends;
    this.series = { price: [], equity: [], drawdown: [] };
    this.main = {};
    this.lookup = {};
    this.linked = true;
    this.markers = null;
    this.busy = false;
    for (const name of this.names) {
      this.charts[name].timeScale().subscribeVisibleLogicalRangeChange((range) => {
        if (!range) return;
        this.others(name, (chart) => chart.timeScale().setVisibleLogicalRange(range));
      });
      this.charts[name].subscribeCrosshairMove((param) => {
        const key = param.time === undefined ? null : timeKey(param.time);
        this.paintLegend(name, key);
        this.others(name, (chart, other) => {
          this.paintLegend(other, key);
          const at = key == null ? null : this.lookup[other]?.get(key);
          if (at && this.main[other]) chart.setCrosshairPosition(at.value, key, this.main[other]);
          else chart.clearCrosshairPosition();
        });
      });
    }
  }

  /** Charts that move with `name`. The guard stops the echo of a programmatic move. */
  others(name, apply) {
    if (this.busy) return;
    this.busy = true;
    for (const other of this.names) {
      if (other === name || (!this.linked && (name === 'price' || other === 'price'))) continue;
      if (this.series[other].length) apply(this.charts[other], other);
    }
    this.busy = false;
  }

  clear() {
    this.markers?.detach();
    this.markers = null;
    for (const name of this.names) {
      const chart = this.charts[name];
      for (const s of this.series[name]) chart.removeSeries(s);
      this.series[name] = [];
      while (chart.panes().length > 1) chart.removePane(chart.panes().length - 1);
      this.main[name] = null;
      this.lookup[name] = null;
      this.legends[name].textContent = '';
    }
  }

  add(name, type, options, data, pane) {
    const s = this.charts[name].addSeries(type, { priceLineVisible: false, lastValueVisible: false, ...options }, pane);
    s.setData(data);
    this.series[name].push(s);
    return s;
  }

  /** rows: [{ time, value, text }] in time order. Hover shows a row; otherwise the last one. */
  setLegend(name, series, rows) {
    this.main[name] = series;
    this.lookup[name] = new Map(rows.map((r) => [r.time, r]));
    this.last ??= {};
    this.last[name] = rows.at(-1);
    this.paintLegend(name, null);
  }

  paintLegend(name, key) {
    const row = (key != null && this.lookup[name]?.get(key)) || this.last?.[name];
    if (row && this.lookup[name]) this.legends[name].textContent = `${timeLabel(row.time)}  ${row.text()}`;
  }

  /** A run from the browser engine. show: { overlays, tdCounts, logEquity } */
  render({ bars, result, show }) {
    this.clear();
    this.linked = true;
    const { start, end } = result;
    const inPoints = result.accounting === 'points';
    const times = result.times.map(chartTime);
    const view = bars.slice(start, end + 1);
    const sig = result.signal || {};
    const f = inPoints ? (v) => pts(v, 0) : (v) => Math.round(v).toLocaleString('en-US');

    const candles = this.add('price', CandlestickSeries, { ...candleSeriesOptions(), lastValueVisible: true },
      view.map((b, i) => ({ time: times[i], open: b.open, high: b.high, low: b.low, close: b.close })));
    const overlays = show.overlays ? sig.overlays || [] : [];
    for (const o of overlays) {
      this.add('price', LineSeries, { color: o.color, lineWidth: 1.5, lineStyle: o.style === 'dashed' ? LineStyle.Dashed : LineStyle.Solid, crosshairMarkerVisible: false }, brokenLine(times.map((time, i) => ({ time, value: o.values[start + i] }))));
    }
    const panes = show.overlays ? sig.panes || [] : [];
    panes.forEach((pane, k) => {
      pane.series.forEach((ser, j) => {
        const data = points(times, ser.values, start);
        const s = ser.type === 'histogram'
          ? this.add('price', HistogramSeries, { color: ser.color }, data.map((d) => (d.value == null ? d : { ...d, color: d.value >= 0 ? C.histUp : C.histDown })), k + 1)
          : this.add('price', LineSeries, { color: ser.color, lineWidth: 1.5, lastValueVisible: true, crosshairMarkerVisible: false }, data, k + 1);
        if (j === 0) for (const level of pane.levels || []) s.createPriceLine({ price: level, color: 'rgba(17,17,17,0.35)', lineStyle: LineStyle.Dotted, lineWidth: 1, axisLabelVisible: false });
      });
      this.charts.price.panes()[k + 1]?.setStretchFactor(0.32);
    });
    this.setLegend('price', candles, view.map((b, i) => ({
      time: times[i],
      value: b.close,
      text: () => [
        `開 ${fmtPrice(b.open)}  高 ${fmtPrice(b.high)}  低 ${fmtPrice(b.low)}  收 ${fmtPrice(b.close)}`,
        ...[...overlays, ...panes.flatMap((p) => p.series)].filter((o) => o.values[start + i] != null).map((o) => `${o.name} ${fmtPrice(o.values[start + i])}`),
      ].join('  '),
    })));

    const marks = [];
    const kinds = new Set(show.tdCounts ? ['setup', 'countdown', 'count'] : ['setup', 'countdown']);
    for (const m of sig.markers || []) {
      if (m.index < start || m.index > end || !kinds.has(m.kind)) continue;
      marks.push({ time: chartTime(bars[m.index].time), position: m.position === 'above' ? 'aboveBar' : 'belowBar', shape: m.shape || 'circle', color: m.color, text: m.text, size: m.kind === 'count' ? 0 : m.kind === 'countdown' ? 1 : 0.1 });
    }
    const all = [...result.trades, ...(result.openTrade ? [result.openTrade] : [])];
    const named = all.length * LABEL_PX_PER_TRADE <= this.charts.price.timeScale().width();
    for (const t of all) {
      const long = t.side === 'long';
      marks.push({ time: chartTime(t.entryTime), position: long ? 'belowBar' : 'aboveBar', shape: long ? 'arrowUp' : 'arrowDown', color: long ? C.long : C.short, text: named ? (long ? '買入' : '沽空') : '', size: named ? 1.3 : 0.8 });
      if (!t.open) marks.push({ time: chartTime(t.exitTime), position: long ? 'aboveBar' : 'belowBar', shape: 'square', color: t.pnl >= 0 ? C.up : C.down, text: named ? (inPoints ? pts(t.pnl) : pct(t.returnPct / 100)) : '', size: named ? 0.8 : 0.5 });
    }
    this.markers = createSeriesMarkers(candles, marks.sort(byTime));

    const log = show.logEquity && !inPoints && result.equity.every((v) => v > 0);
    this.charts.equity.priceScale('right').applyOptions({ mode: log ? PriceScaleMode.Logarithmic : PriceScaleMode.Normal });
    this.add('equity', LineSeries, buyHoldLineOptions(), points(times, result.benchmark));
    const equity = this.add('equity', AreaSeries, { ...strategyAreaOptions(), lastValueVisible: true }, points(times, result.equity));
    this.add('equity', HistogramSeries, { priceScaleId: 'pos' }, times.map((time, i) => ({ time, value: result.positions[i] ? 1 : 0, color: result.positions[i] > 0 ? C.exposureLong : C.exposureShort })));
    this.charts.equity.priceScale('pos').applyOptions({ scaleMargins: { top: 0.95, bottom: 0 }, visible: false });
    this.setLegend('equity', equity, times.map((time, i) => ({
      time,
      value: result.equity[i],
      text: () => `策略 ${f(result.equity[i])}  買入持有 ${f(result.benchmark[i])}  ${result.positions[i] > 0 ? '好倉' : result.positions[i] < 0 ? '淡倉' : '現金'}`,
    })));

    this.drawDrawdown(times, result.drawdown, result.benchmarkDrawdown, inPoints);
    for (const n of this.names) this.charts[n].timeScale().fitContent();
  }

  drawDrawdown(times, own, bench, inPoints) {
    const f = inPoints ? (v) => pts(v, 0) : (v) => pct(v);
    this.charts.drawdown.applyOptions({ localization: { priceFormatter: (p) => (inPoints ? axis(p) : `${(p * 100).toFixed(0)}%`) } });
    if (bench) this.add('drawdown', LineSeries, { color: C.bhDrawdown, lineWidth: 1 }, points(times, bench));
    const s = this.add('drawdown', BaselineSeries, drawdownSeriesOptions(), points(times, own));
    this.setLegend('drawdown', s, times.map((time, i) => ({ time, value: own[i], text: () => `策略 ${f(own[i])}${bench ? `  買入持有 ${f(bench[i])}` : ''}` })));
  }

  /**
   * A stored HSI run: daily net points, plus the stored price drawing when one exists.
   * @param report from labReport, @param overlay { candles, line, markers } or null, @param show { overlays, recent }
   */
  renderLab({ report, overlay, show }) {
    this.clear();
    const times = report.times.map(chartTime);
    this.linked = !overlay?.candles?.length;

    if (this.linked) {
      const net = report.changes.values;
      const s = this.add('price', HistogramSeries, {}, times.map((time, i) => ({ time, value: net[i], color: net[i] >= 0 ? C.up : C.down })));
      this.setLegend('price', s, times.map((time, i) => ({ time, value: net[i], text: () => `當日淨點數 ${pts(net[i], 1)}` })));
    } else {
      const bars = overlay.candles.map((b) => ({ ...b, time: chartTime(b.time) }));
      const s = this.add('price', CandlestickSeries, { ...candleSeriesOptions(), lastValueVisible: true }, bars.map((b) => ({ time: b.time, open: b.open, high: b.high, low: b.low, close: b.close })));
      this.setLegend('price', s, bars.map((b) => ({ time: b.time, value: b.close, text: () => `開 ${fmtPrice(b.open)}  高 ${fmtPrice(b.high)}  低 ${fmtPrice(b.low)}  收 ${fmtPrice(b.close)}` })));
      if (show.overlays) {
        this.add('price', LineSeries, { lineWidth: 1.5, crosshairMarkerVisible: false }, brokenLine(overlay.line.map((p) => ({ time: chartTime(p.time), value: p.value, color: p.dir === 1 ? C.up : C.down }))));
        this.markers = createSeriesMarkers(s, overlay.markers.map((m) => ({ ...supertrendLabel(m.side), time: snap(bars, chartTime(m.time)) })).sort(byTime));
      }
    }

    this.charts.equity.priceScale('right').applyOptions({ mode: PriceScaleMode.Normal });
    const equity = this.add('equity', AreaSeries, { ...strategyAreaOptions(), lastValueVisible: true }, points(times, report.equity));
    this.setLegend('equity', equity, times.map((time, i) => ({ time, value: report.equity[i], text: () => `累計淨點數 ${pts(report.equity[i], 1)}` })));
    this.drawDrawdown(times, report.drawdown, null, true);
    for (const n of this.names) this.charts[n].timeScale().fitContent();
    if (!this.linked && show.recent) this.showRecent(true);
  }

  showRecent(recent) {
    const scale = this.charts.price.timeScale();
    const n = this.lookup.price?.size || 0;
    if (recent && n > RECENT_BARS) scale.setVisibleLogicalRange({ from: n - RECENT_BARS, to: n + 4 });
    else scale.fitContent();
  }

  focus(from, to, pad = 25) {
    for (const name of this.linked ? ['price'] : ['price', 'equity']) {
      const scale = this.charts[name].timeScale();
      const a = scale.timeToIndex(chartTime(from), true);
      const b = scale.timeToIndex(chartTime(to), true);
      if (a != null && b != null) scale.setVisibleLogicalRange({ from: a - pad, to: b + pad });
    }
  }
}

function snap(bars, time) {
  let lo = 0;
  let hi = bars.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (bars[mid].time <= time) lo = mid;
    else hi = mid - 1;
  }
  return bars[lo].time;
}
