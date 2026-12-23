import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deskAssumptions } from '../composition/assumptions.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

test('assumptions name the fill, the cost and the session for each kind of run', () => {
  for (const mode of ['equity', 'hsi-daily', 'matrix']) {
    const copy = deskAssumptions({ mode });
    assert.match(copy.line, /historical fills only/);
    assert.match(copy.line, /並非實時訊號或買賣指令 \(not a live order\)/);
    for (const key of ['fill', 'cost', 'session', 'data']) assert.ok(copy[key].length > 5, `${mode} ${key}`);
  }

  const equity = deskAssumptions({ mode: 'equity', commission: 2, slippage: 1 });
  assert.match(equity.fill, /下一根開市價成交/);
  assert.equal(equity.cost, '每邊佣金 2 基點、滑價 1 基點 (bps)。只做好倉。');
  assert.match(equity.data, /不計股息/);
  assert.match(deskAssumptions({ mode: 'equity', adjusted: true }).data, /股息（總回報）/);
  assert.match(deskAssumptions({ mode: 'equity', allowShort: true, shortBorrow: 3 }).cost, /容許沽空，借貨費每年 3%/);
  assert.match(deskAssumptions({ mode: 'equity', commission: 0, slippage: 0 }).cost, /佣金 0 基點、滑價 0 基點/);

  const daily = deskAssumptions({ mode: 'hsi-daily' });
  assert.match(daily.cost, /點數計算，不扣基點佣金或點數成本/);
  assert.doesNotMatch(daily.session, /09:15/);

  const matrix = deskAssumptions({ mode: 'matrix', costPoints: 6 });
  assert.match(matrix.cost, /來回 6 點 \(round trip\)/);
  assert.match(matrix.cost, /1m 離場 8 點，其他 6 點/);
  assert.match(matrix.fill, /方向取自上一根已完成 K 線/);
  assert.match(matrix.session, /09:15–12:00、13:00–16:30/);
  assert.match(matrix.data, /倍數 2\.5、EMA 平滑 2/);
  assert.match(matrix.data, /不會重播分鐘 K 線/);
});

test('the page shows assumptions before the result, and the method after it', () => {
  const html = readFileSync(join(root, 'backtest/index.html'), 'utf8');
  const equity = deskAssumptions({ mode: 'equity' });
  assert.ok(html.includes(`id="assumptions-line">${equity.line}<`), 'the disclosure is in the HTML before scripts run');
  assert.ok(html.includes(`id="assumptions-session">${equity.session}<`));
  const order = ['id="controls"', 'id="notices"', 'id="assumptions"', 'id="kpis"', 'id="chart-price"', 'id="performance"', 'id="trades"', 'id="exports"', 'id="method"'];
  const at = order.map((id) => html.indexOf(id));
  assert.ok(at.every((n) => n > 0), String(at));
  assert.deepEqual(at, at.slice().sort((a, b) => a - b));
  const method = html.slice(html.indexOf('id="method"'));
  assert.match(method, /每日淨點數平均 ÷ 標準差 × √252/);
  assert.match(method, /每年 K 線數按數據實際計算/);
  assert.match(method, /屬上限估算/);
  assert.match(method, /multiple testing/);
  assert.doesNotMatch(html, /\b15m\b/);
  assert.doesNotMatch(html, /BTST/);
  assert.match(html.slice(html.indexOf('id="newsletter"')), /每朝 9 點前/);

  const app = readFileSync(join(root, 'backtest/app.js'), 'utf8');
  assert.match(app, /paintAssumptions\(/);
  assert.match(app, /function emptyState/);
  assert.match(readFileSync(join(root, 'backtest/charts.js'), 'utf8'), /fontSize: 12/);
});

test('the release map points at real modules and carries one version', () => {
  const html = readFileSync(join(root, 'backtest/index.html'), 'utf8');
  const map = JSON.parse(/<script type="importmap">([\s\S]*?)<\/script>/.exec(html)[1]).imports;
  const version = /src="\/backtest\/app\.js\?v=([\w-]+)"/.exec(html)[1];
  assert.ok(html.includes(`/backtest/backtest.css?v=${version}"`));
  for (const [from, to] of Object.entries(map)) {
    assert.ok(existsSync(join(root, from)), from);
    assert.equal(to, `${from}?v=${version}`);
  }
  assert.ok(html.indexOf('importmap') < html.indexOf('modulepreload'), 'an import map must come before any module load');
});
