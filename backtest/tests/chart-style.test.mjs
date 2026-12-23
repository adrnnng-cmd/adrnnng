import test from 'node:test';
import assert from 'node:assert/strict';
import { CHART, candleSeriesOptions, strategyAreaOptions, drawdownSeriesOptions, supertrendLabel } from '../chart-style.js';

test('chart series share one set of up, down and accent colours', () => {
  const candles = candleSeriesOptions();
  const area = strategyAreaOptions();
  const drop = drawdownSeriesOptions();
  assert.equal(candles.upColor, CHART.up);
  assert.equal(candles.downColor, CHART.down);
  assert.equal(candles.upColor, '#0b8a3e');
  assert.equal(candles.downColor, '#d0182a');
  assert.equal(area.lineColor, CHART.accent);
  assert.equal(area.topColor, 'rgba(17,17,17,0.12)');
  assert.equal(drop.bottomLineColor, CHART.down);
  assert.equal(drop.topLineColor, CHART.down);

  assert.equal(supertrendLabel(1).text, 'Buy');
  assert.equal(supertrendLabel(1).color, CHART.up);
  assert.equal(supertrendLabel(-1).text, 'Sell');
  assert.equal(supertrendLabel('short').color, CHART.down);
  assert.equal(supertrendLabel('long').position, 'belowBar');
  assert.equal(CHART.text, '#333333');
});
