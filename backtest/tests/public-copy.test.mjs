import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const files = [
  'index.html',
  'llms.txt',
  'backtest/index.html',
  'backtest/app.js',
  'backtest/providers/static-csv.js',
  'backtest/providers/hsi-futures.js',
  'backtest/providers/index.js',
  'assets/js/home.js',
  'assets/js/site.js',
  'backtest/data/prices/manifest.json',
];

test('public pages and the price manifest do not name a data vendor', () => {
  const hit = [];
  for (const file of files) {
    const text = readFileSync(join(root, file), 'utf8');
    if (/\byahoo\b|\bfutu\b/i.test(text)) hit.push(file);
  }
  assert.deepEqual(hit, []);
});

test('no script or style on the backtest page names a data vendor or an old brand handle', () => {
  const served = readdirSync(join(root, 'backtest'), { recursive: true }).map(String)
    .filter((f) => /\.(js|css|html)$/.test(f) && !/^(tests|data)\b/.test(f));
  assert.ok(served.includes(join('ui', 'views.js')));
  assert.deepEqual(served.filter((f) => /\byahoo\b|\bfutu\b|ADRRR|@adrnnng/i.test(readFileSync(join(root, 'backtest', f), 'utf8'))), []);
});
