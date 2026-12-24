import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  ARCHIVE_DESCRIPTION,
  ARCHIVE_TITLE,
  HOME_DESCRIPTION,
  HOME_H1,
  HOME_TITLE,
  applyHomePreview,
  applyHomeRecent,
  buildPreview,
  crawlerDek,
  parseEdition,
  patchNewsArchive,
  recentEditionLinks,
  serpHookFromTitle,
  syncSite,
} from '../home-preview.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (rel) => readFile(join(root, rel), 'utf8');

const EDITION = `<html lang="zh-Hant-HK"><head>
<title>測試鉤子｜10月26日港股美股盤前早報 — ADRRR</title>
</head><body>
<section class="edition"><div class="kicker">每日簡報<span class="sep">/</span>Daily Briefing<span class="sep">/</span>2026年10月26日（一）</div>
<h1>晨報摘要｜2026年10月26日（一）</h1></section>
<p class="mw-intro"><b>早晨。</b>標普500 (S&amp;P 500) 收市。</p>
<article class="lead" id="s1"><h2>Lead headline for the fixture edition</h2><p class="body">body fallback</p></article>
<h3>第一則要聞長標題用來通過長度過濾條件</h3>
<h3>板塊表現Sector Performance</h3>
<h3>第二則要聞同樣需要超過十六個字元以上</h3>
<table class="mkt"><tr><td class="n">標普500 S&amp;P 500<span class="sub">10/23</span></td><td class="v"><span class="v">7,623.68</span><span class="dl" hidden>(D)</span></td><td class="c down"><span class="c down">▼0.52%</span></td></tr></table>
</body></html>`;

const HOME_SHELL = `<p class="kicker" id="report-kicker">晨報摘要 <span class="sep">/</span> Morning Report</p>
<h1 id="report-lead"><a href="/news/">港股美股盤前早報</a></h1>
<p class="dek" id="report-dek"></p>
<ol class="front-list" id="report-stories"></ol>
<p class="read"><a id="report-link" href="/news/">Read the report <span class="arrow">→</span></a></p>
<table class="mkt" id="report-markets"></table>`;

test('serp_hook comes from the locked title template and is empty when the hook is absent', () => {
  assert.equal(serpHookFromTitle('測試鉤子｜10月26日港股美股盤前早報 — ADRRR', '20261026'), '測試鉤子');
  assert.equal(serpHookFromTitle('10月26日港股美股盤前早報 — ADRRR', '20261026'), '');
  assert.equal(serpHookFromTitle('測試鉤子｜10月25日港股美股盤前早報 — ADRRR', '20261026'), '');
  assert.equal(serpHookFromTitle('測試鉤子｜10月26日港股美股盤前早報 — ADRRR', '20261025'), '');
});

test('edition parse keeps the lead, drops hidden market text, and skips section headings', () => {
  const parsed = parseEdition(EDITION);
  assert.equal(parsed.lead, 'Lead headline for the fixture edition');
  assert.match(parsed.dek, /^早晨。標普500 \(S&P 500\)/);
  assert.equal(parsed.kicker, '每日簡報/Daily Briefing/2026年10月26日（一）');
  assert.deepEqual(parsed.stories, [
    '第一則要聞長標題用來通過長度過濾條件',
    '第二則要聞同樣需要超過十六個字元以上',
  ]);
  assert.deepEqual(parsed.markets, [
    { name: '標普500', value: '7,623.68', change: '▼0.52%', dir: 'down' },
  ]);
});

test('digest serp_hook wins, including an explicit empty string', async () => {
  const site = await mkdtemp(join(tmpdir(), 'adrnnng-home-'));
  const digest = await mkdtemp(join(tmpdir(), 'adrnnng-digest-'));
  await mkdir(join(site, 'news', '20261026'), { recursive: true });
  await writeFile(join(site, 'news', '20261026', 'index.html'), EDITION);
  await writeFile(join(site, 'index.html'), HOME_SHELL);
  await writeFile(join(digest, '2026-10-26.json'), JSON.stringify({ serp_hook: 'digest hook' }));

  const withDigest = buildPreview({
    siteDir: site,
    ymd: '20261026',
    html: EDITION,
    digestDir: digest,
  });
  assert.equal(withDigest.serp_hook, 'digest hook');
  assert.equal(withDigest.href, '/news/20261026/');
  assert.match(crawlerDek(withDigest), /^digest hook /);
  assert.match(crawlerDek(withDigest), /Lead headline for the fixture edition/);

  await writeFile(join(digest, '2026-10-26.json'), JSON.stringify({ edition: { serp_hook: '' } }));
  const empty = buildPreview({ siteDir: site, ymd: '20261026', html: EDITION, digestDir: digest });
  assert.equal(empty.serp_hook, '');

  const fromTitle = buildPreview({ siteDir: site, ymd: '20261026', html: EDITION });
  assert.equal(fromTitle.serp_hook, '測試鉤子');

  const before = await readFile(join(site, 'news', '20261026', 'index.html'));
  const synced = syncSite(site, { digestDir: digest });
  assert.equal(synced.preview.serp_hook, '');
  const after = await readFile(join(site, 'news', '20261026', 'index.html'));
  assert.equal(after.equals(before), true);
  const home = await readFile(join(site, 'index.html'), 'utf8');
  assert.match(home, new RegExp(`name="description" content="${HOME_DESCRIPTION}"`));
  assert.match(home, new RegExp(`property="og:description" content="${HOME_DESCRIPTION}"`));
  assert.match(home, new RegExp(`name="twitter:description" content="${HOME_DESCRIPTION}"`));
  assert.doesNotMatch(home, /爭取/);
  assert.match(home, new RegExp(`<h1 id="report-lead"><a href="/news/20261026/">${HOME_H1}</a></h1>`));
  assert.match(home, /id="report-link" href="\/news\/20261026\/"/);
  assert.match(home, /Lead headline for the fixture edition/);
  assert.match(home, /標普500/);
  const preview = JSON.parse(await readFile(join(site, 'assets/news-preview.json'), 'utf8'));
  assert.equal(preview.serp_hook, '');
  assert.equal(preview.lead, 'Lead headline for the fixture edition');
});

test('archive patch writes the approved title and description on every meta field', () => {
  const title = '港股美股盤前早報往期 — News Chart';
  const description = '港股美股盤前早報往期全文，涵蓋隔夜美股、港股盤前、經濟數據與異動股。港股美股早報，每朝 9 點前。News Chart by ADRRR。';
  assert.equal(ARCHIVE_TITLE, title);
  assert.equal(ARCHIVE_DESCRIPTION, description);
  const raw = '<html lang="zh-Hant-HK"><head><title>晨報摘要 · 往期 Archive</title><link rel="canonical" href="https://news-chart.com/news/"><meta property="og:title" content="港股美股盤前早報 往期｜HK &amp; US Stocks Morning Report Archive — ADRRR"><meta property="og:description" content="old og"><meta name="twitter:title" content="old twitter title"><meta name="twitter:description" content="old twitter"></head><body><h1>港股美股盤前早報往期 <small>Archive</small></h1><p class="dek">共 41 期</p><footer class="foot"></footer></body></html>';
  const once = patchNewsArchive(raw);
  const twice = patchNewsArchive(once);
  assert.equal(twice, once);
  assert.match(once, /<html lang="zh-Hant-HK">/);
  assert.match(once, /rel="canonical" href="https:\/\/news-chart\.com\/news\/"/);
  assert.match(once, /<h1>港股美股盤前早報往期 <small>Archive<\/small><\/h1>/);
  assert.match(once, /共 41 期/);
  assert.match(once, /<title>港股美股盤前早報往期 — News Chart<\/title>/);
  assert.match(once, /property="og:title" content="港股美股盤前早報往期 — News Chart"/);
  assert.match(once, /name="twitter:title" content="港股美股盤前早報往期 — News Chart"/);
  assert.match(once, /name="description" content="港股美股盤前早報往期全文，涵蓋隔夜美股、港股盤前、經濟數據與異動股。港股美股早報，每朝 9 點前。News Chart by ADRRR。"/);
  assert.match(once, /property="og:description" content="港股美股盤前早報往期全文，涵蓋隔夜美股、港股盤前、經濟數據與異動股。港股美股早報，每朝 9 點前。News Chart by ADRRR。"/);
  assert.match(once, /name="twitter:description" content="港股美股盤前早報往期全文，涵蓋隔夜美股、港股盤前、經濟數據與異動股。港股美股早報，每朝 9 點前。News Chart by ADRRR。"/);
  assert.match(once, /property="og:site_name" content="News Chart"/);
  assert.match(once, /embed-subscribe\/news-chart/);
  assert.match(once, /\/assets\/css\/newsletter\.css/);
  assert.doesNotMatch(once, /晨報摘要 · 往期 Archive/);
  assert.doesNotMatch(once, /HK &amp; US Stocks Morning Report Archive/);
  assert.doesNotMatch(once, /港股美股晨報往期全文/);
  assert.doesNotMatch(once, /爭取|V14 Capital|News Lab/);
});

test('applyHomePreview refuses an index shell without the cover markers', () => {
  assert.throws(() => applyHomePreview('<h1>no markers</h1>', { href: '/news/20261026/' }), /missing #report-kicker/);
});

test('committed home, backtest, and redirects are crawlable', async () => {
  const home = await read('index.html');
  const backtest = await read('backtest/index.html');
  const redirects = await read('_redirects');
  assert.match(home, /<html lang="zh-Hant-HK">/);
  assert.match(home, /<title>港股美股盤前早報｜News Chart<\/title>/);
  assert.match(home, new RegExp(`name="description" content="${HOME_DESCRIPTION}"`));
  assert.match(home, new RegExp(`property="og:description" content="${HOME_DESCRIPTION}"`));
  assert.match(home, new RegExp(`name="twitter:description" content="${HOME_DESCRIPTION}"`));
  assert.doesNotMatch(home, /爭取/);
  assert.equal(HOME_TITLE, '港股美股盤前早報｜News Chart');
  assert.match(home, /<h1 id="report-lead"><a href="\/news\/\d{8}\/">港股美股盤前早報<\/a><\/h1>/);
  const dek = /<p class="dek" id="report-dek">([^<]+)<\/p>/.exec(home);
  assert.ok(dek && [...dek[1]].length > 40, 'static dek');
  assert.match(home, /<ol class="front-list" id="report-stories">[\s\S]*<li>/);
  assert.match(home, /id="newsletter"/);
  assert.doesNotMatch(home, /Today's Morning Report/);
  assert.match(backtest, /<h1 id="run-title">港股美股策略回測 <small>Backtest<\/small><\/h1>/);
  assert.match(backtest, /用公開策略重播歷史價格，列出每個假設。/);
  assert.doesNotMatch(backtest, /Loading prices/);
  assert.match(redirects, /^https:\/\/www\.adrnnng\.com\/\* https:\/\/adrnnng\.com\/:splat 301$/m);
  assert.match(redirects, /^http:\/\/www\.adrnnng\.com\/\* https:\/\/adrnnng\.com\/:splat 301$/m);
  assert.match(redirects, /^\/backtesting\/\* \/backtest\/:splat 301$/m);
  assert.match(redirects, /^\/backtesting \/backtest\/ 301$/m);
});

test('committed homepage hub lists seven recent editions and six guides without changing H1 or title', async () => {
  const home = await read('index.html');
  assert.match(home, /<title>港股美股盤前早報｜News Chart<\/title>/);
  assert.match(home, /<h1 id="report-lead"><a href="\/news\/\d{8}\/">港股美股盤前早報<\/a><\/h1>/);
  const doorsAt = home.indexOf('id="tools"');
  const hubAt = home.indexOf('class="home-hub wrap"');
  const newsAt = home.indexOf('id="newsletter"');
  assert.ok(doorsAt >= 0 && hubAt > doorsAt && newsAt > hubAt, 'hub sits after .doors and before #newsletter');
  assert.match(home, /<h2 id="home-recent-h">近期晨報 <small>Recent Morning Reports<\/small><\/h2>/);
  assert.match(home, /<h2 id="home-guides-h">香港股票與環球指數指南 <small>Guides<\/small><\/h2>/);
  const recent = [...home.matchAll(/<ul id="home-recent-list">([\s\S]*?)<\/ul>/g)][0]?.[1] || '';
  const recentHrefs = [...recent.matchAll(/href="(\/news\/\d{8}\/)"/g)].map((m) => m[1]);
  assert.deepEqual(recentHrefs, [
    '/news/20261223/',
    '/news/20261222/',
    '/news/20261221/',
    '/news/20261218/',
    '/news/20261217/',
    '/news/20261216/',
    '/news/20261215/',
  ]);
  assert.match(home, /href="\/news\/">全部往期 →<\/a>/);
  for (const href of [
    '/blog/hsi-constituents-weights/',
    '/blog/hstech-constituents-weights/',
    '/blog/hk-warrants-cbbc-guide/',
    '/blog/hk-stock-connect-southbound-guide/',
    '/blog/hk-ipo-grey-market-fini-guide/',
    '/blog/hk-adr-black-futures-guide/',
  ]) {
    assert.match(home, new RegExp(`href="${href}"`));
  }
  assert.match(home, /href="\/blog\/">全部 Blog →<\/a>/);
  assert.doesNotMatch(home, /爭取/);
});

test('home-preview rewrites the recent list from /news/ and leaves it alone when editions are absent', async () => {
  const site = await mkdtemp(join(tmpdir(), 'adrnnng-recent-'));
  const home = `${HOME_SHELL}
<section class="home-hub wrap" aria-labelledby="home-recent-h">
  <h2 id="home-recent-h">近期晨報 <small>Recent Morning Reports</small></h2>
  <ul id="home-recent-list">
    <li><a href="/news/20261215/">fallback edition</a></li>
  </ul>
  <p><a href="/news/">全部往期 →</a></p>
  <h2 id="home-guides-h">香港股票與環球指數指南 <small>Guides</small></h2>
  <ul id="home-guides-list">
    <li><a href="/blog/hsi-constituents-weights/">恒生指數成分股與權重</a></li>
  </ul>
</section>`;
  await writeFile(join(site, 'index.html'), home);
  const skipped = syncSite(site);
  assert.equal(skipped.updated, false);
  assert.equal(await readFile(join(site, 'index.html'), 'utf8'), home);

  const days = ['20261020', '20261021', '20261022', '20261023', '20261024', '20261026', '20261027', '20261028'];
  for (const ymd of days) {
    await mkdir(join(site, 'news', ymd), { recursive: true });
    const html = EDITION
      .replaceAll('20261026', ymd)
      .replace('10月26日', `${Number(ymd.slice(4, 6))}月${Number(ymd.slice(6, 8))}日`)
      .replace('<h1>晨報摘要｜2026年10月26日（一）</h1>', `<h1>${Number(ymd.slice(4, 6))}月${Number(ymd.slice(6, 8))}日港股美股盤前早報｜fixture ${ymd}</h1>`);
    await writeFile(join(site, 'news', ymd, 'index.html'), html);
  }
  const links = recentEditionLinks(site);
  assert.deepEqual(links.map((item) => item.ymd), ['20261028', '20261027', '20261026', '20261024', '20261023', '20261022', '20261021']);
  assert.equal(links[0].title, '10月28日港股美股盤前早報｜fixture 20261028');

  const synced = syncSite(site);
  assert.equal(synced.updated, true);
  const updated = await readFile(join(site, 'index.html'), 'utf8');
  const recent = /<ul id="home-recent-list">([\s\S]*?)<\/ul>/.exec(updated)?.[1] || '';
  assert.deepEqual([...recent.matchAll(/href="(\/news\/\d{8}\/)"/g)].map((m) => m[1]), [
    '/news/20261028/',
    '/news/20261027/',
    '/news/20261026/',
    '/news/20261024/',
    '/news/20261023/',
    '/news/20261022/',
    '/news/20261021/',
  ]);
  assert.match(updated, /href="\/blog\/hsi-constituents-weights\/">恒生指數成分股與權重<\/a>/);
  assert.doesNotMatch(updated, /fallback edition/);
  assert.equal(applyHomeRecent('<p>no list</p>', links), '<p>no list</p>');
});

test('archive patch keeps a future 重點指南 block on /news/index.html', async () => {
  const site = await mkdtemp(join(tmpdir(), 'adrnnng-archive-'));
  await mkdir(join(site, 'news', '20261026'), { recursive: true });
  await writeFile(join(site, 'news', '20261026', 'index.html'), EDITION);
  await writeFile(join(site, 'index.html'), HOME_SHELL);
  const guides = `<section class="related-guides" id="related-guides" aria-labelledby="related-guides-h">
  <div class="sh"><h2 id="related-guides-h"><span class="zh">重點指南</span>Related Guides</h2></div>
  <ul class="rg-list">
    <li><a href="/blog/hsi-constituents-weights/">恒生指數成分股與權重</a></li>
    <li><a href="/blog/hk-warrants-cbbc-guide/">港股窩輪與牛熊證</a></li>
  </ul>
</section>`;
  const archive = `<html lang="zh-Hant-HK"><head><title>晨報摘要 · 往期 Archive</title></head><body><h1>港股美股盤前早報往期 <small>Archive</small></h1>${guides}<footer class="foot"></footer></body></html>`;
  await writeFile(join(site, 'news', 'index.html'), archive);
  const patched = patchNewsArchive(archive);
  assert.match(patched, /重點指南/);
  assert.match(patched, /href="\/blog\/hsi-constituents-weights\/"/);
  assert.match(patched, /href="\/blog\/hk-warrants-cbbc-guide\/"/);
  syncSite(site);
  const after = await readFile(join(site, 'news', 'index.html'), 'utf8');
  assert.match(after, /id="related-guides"/);
  assert.match(after, /重點指南/);
  assert.match(after, /href="\/blog\/hsi-constituents-weights\/">恒生指數成分股與權重<\/a>/);
  assert.match(after, /href="\/blog\/hk-warrants-cbbc-guide\/">港股窩輪與牛熊證<\/a>/);
  assert.match(patched, /href="\/movers\/">港股異動<\/a>：今日升幅榜、跌幅榜與板塊熱力圖/);
  assert.match(after, /href="\/movers\/">港股異動<\/a>：今日升幅榜、跌幅榜與板塊熱力圖/);
});

test('archive patch rewrites the /news/ footer Movers label and keeps a single 港股異動 guide item', () => {
  const archive = `<html><body><section class="archive-guides" id="archive-guides"><div class="sh"><h2 id="archive-guides-h"><span class="zh">重點指南</span>Related Guides</h2></div><ul class="rg-list"><li><a href="/blog/hsi-constituents-weights/">恒生指數成分股與權重</a></li></ul></section><footer class="site-footer" data-site-footer><div class="wrap"><div class="row"><span>News Chart</span><span><a href="/backtest/">Backtest</a> · <a href="/movers/">Movers</a> · <a href="/politician-tracker/">Politician Tracker</a> · <a href="/news/">Morning Report</a> · <a href="/blog/">Blog</a></span></div></div></footer></body></html>`;
  const once = patchNewsArchive(archive);
  const twice = patchNewsArchive(once);
  assert.match(once, /href="\/movers\/">港股異動<\/a>/);
  assert.doesNotMatch(once, /href="\/movers\/">Movers<\/a>/);
  assert.equal((once.match(/今日升幅榜、跌幅榜與板塊熱力圖/g) || []).length, 1);
  assert.equal(twice, once);
});
