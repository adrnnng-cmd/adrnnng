import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { promisify } from 'node:util';
import vm from 'node:vm';
import { BLOG_LINK, TOP_NAV, headerInner } from '../../assets/js/chrome-html.js';
import { applyHeaders } from '../headers.mjs';
import { blogDrift, loadPosts, pagePosts, postSearchText, renderIndex, topicCatalog } from '../blog.mjs';
import { postMatches } from '../../assets/js/blog.js';
import { isHandAuthoredBlog, stampHtml, stampSite } from '../seo-meta.mjs';
import { buildSitemaps, extractLocs } from '../sitemap.mjs';

const exec = promisify(execFile);
const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');
const registry = JSON.parse(read('assets/tools.json'));

const ARTICLE = 'blog/hsi-constituents-weights/index.html';
const INDEX = 'blog/index.html';
const TITLE = '恒生指數成分股與權重拆解｜2026年12月7日生效95隻名單 — News Chart';
const H1 = '恒生指數成分股與權重拆解：2026年12月7日生效完整名單';
const DESC = '拆解恒生指數點樣計、權重點樣左右升跌，並列出 2026 年 12 月 7 日生效的完整 95 隻成分股與模擬權重。資料來自恒生指數公司 2026 年 11 月 20 日季度檢討公告。';
const CANON = 'https://news-chart.com/blog/hsi-constituents-weights/';
const BANNED = /News Lab|V14 Capital|爭取|如發現錯誤，本站擬按公開資料核對並更正/;

test('the constituent script installs the calculator and the table', () => {
  vm.runInNewContext(read('blog/hsi-constituents-weights/hsi.js'), {
    document: {
      getElementById: () => null,
      querySelectorAll: () => [],
    },
  }, { filename: 'hsi.js' });
});

function jsonLdBlocks(html) {
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
}

function typesOf(node, out = []) {
  if (!node || typeof node !== 'object') return out;
  if (Array.isArray(node)) {
    for (const item of node) typesOf(item, out);
    return out;
  }
  for (const t of [].concat(node['@type'] || [])) if (typeof t === 'string') out.push(t);
  if (node['@graph']) typesOf(node['@graph'], out);
  return out;
}

test('blog index lists the HSI article with Traditional Chinese meta and collection schema', () => {
  const html = read(INDEX);
  assert.match(html, /<html lang="zh-Hant-HK">/);
  const indexTitle = 'Blog｜港美亞指數成分股與港股實戰指南 — News Chart';
  const indexDesc = 'News Chart 投資研究筆記，涵蓋恒生指數、標普 500、Nasdaq-100 等港美亞主要指數成分股與權重拆解，以及港股通、除淨收息、交易費用等香港股票實戰指南。';
  const indexDek = '港美亞主要指數成分股與權重拆解，以及香港股票實戰指南。';
  assert.match(html, new RegExp(`<title>${indexTitle}</title>`));
  assert.match(html, /<h1>Blog<\/h1>/);
  assert.match(html, new RegExp(`<p class="dek">${indexDek}</p>`));
  assert.doesNotMatch(html, /港股研究筆記/);
  assert.match(html, /<link rel="canonical" href="https:\/\/news-chart\.com\/blog\/">/);
  assert.match(html, /property="og:url" content="https:\/\/news-chart\.com\/blog\/"/);
  assert.match(html, /property="og:locale" content="zh_HK"/);
  assert.match(html, new RegExp(`property="og:title" content="${indexTitle}"`));
  assert.match(html, new RegExp(`name="twitter:title" content="${indexTitle}"`));
  assert.match(html, new RegExp(`name="description" content="${indexDesc}"`));
  assert.match(html, new RegExp(`property="og:description" content="${indexDesc}"`));
  assert.match(html, new RegExp(`name="twitter:description" content="${indexDesc}"`));
  const collection = jsonLdBlocks(html).flatMap((block) => block['@graph'] || []).find((node) => [].concat(node['@type']).includes('Blog'));
  assert.equal(collection.name, indexTitle);
  assert.equal(collection.headline, indexTitle);
  assert.equal(collection.description, indexDesc);
  assert.doesNotMatch(`${indexTitle}\n${indexDesc}\n${indexDek}`, BANNED);
  assert.doesNotMatch(`${indexTitle}\n${indexDesc}\n${indexDek}`, /ADRRR|adrnnng/);
  assert.match(html, /href="\/assets\/css\/blog\.css"/);
  assert.match(html, /href="\/assets\/css\/theme\.css"/);
  assert.match(html, /src="\/assets\/js\/site\.js"/);
  assert.match(html, /data-site-header/);
  assert.match(html, /<footer class="site-footer" data-site-footer>\s*<div class="wrap">/);
  assert.match(html, /港股專題/);
  assert.match(html, /2026年12月1日/);
  assert.match(html, /約 9 分鐘閱讀/);
  assert.match(html, /<a class="post-card-link" href="\/blog\/dow-jones-djia-constituents-weights\/">/);
  assert.match(html, /<a class="post-card-link" href="\/blog\/sp500-constituents-weights\/">/);
  assert.match(html, /<a class="post-card-link" href="\/blog\/hsi-constituents-weights\/">/);
  assert.match(html, /<a class="post-card-link" href="\/blog\/hstech-constituents-weights\/">/);
  assert.match(html, /<a class="post-card-link" href="\/blog\/qqq-nasdaq-100-constituents-weights\/">/);
  assert.ok(html.indexOf('/blog/dow-jones-djia-constituents-weights/') < html.indexOf('/blog/sp500-constituents-weights/'));
  assert.ok(html.indexOf('/blog/sp500-constituents-weights/') < html.indexOf('/blog/hsi-constituents-weights/'));
  assert.ok(html.indexOf('/blog/hsi-constituents-weights/') < html.indexOf('/blog/hstech-constituents-weights/'));
  assert.ok(html.indexOf('/blog/hstech-constituents-weights/') < html.indexOf('/blog/qqq-nasdaq-100-constituents-weights/'));
  assert.match(html, /data-blog-index/);
  assert.match(html, /id="blog-q"/);
  assert.match(html, /重設篩選/);
  assert.match(html, /class="empty-state" data-empty hidden/);
  assert.match(html, /共 <span class="num" data-result-n>36<\/span> 篇/);
  assert.match(html, /src="\/assets\/js\/blog\.js"/);
  assert.match(html, /class="topic-pill" data-topic="" aria-pressed="true">全部 <span class="pill-n">36<\/span>/);
  for (const [topic, n] of [['指數拆解', 25], ['美股', 7], ['ETF', 17], ['道瓊斯指數', 1], ['標普500', 1], ['港股', 15], ['權重與調整', 5], ['恒生指數', 1], ['恒生科技指數', 2], ['納斯達克100', 1], ['A股', 3], ['滬深300', 1], ['恒生國企指數', 1], ['日股', 1], ['日經225', 1], ['羅素2000', 1], ['費城半導體', 1], ['富時中國A50', 1], ['波動率', 1], ['VIX', 1], ['台股', 1], ['台灣加權指數', 1], ['韓股', 1], ['KOSPI', 1], ['全球', 2], ['MSCI世界', 1], ['港股實戰', 10], ['港股通', 1], ['ADR', 1], ['除淨收息', 1], ['交易費用', 1], ['窩輪', 1], ['競價時段', 1], ['IPO', 1], ['沽空', 1], ['價位', 1], ['高息ETF', 1], ['市場評論', 1]]) {
    assert.match(html, new RegExp(`data-topic="${topic}" aria-pressed="false">${topic} <span class="pill-n">${n}</span>`));
  }
  const items = [...html.matchAll(/<li class="post-item"[\s\S]*?<\/li>/g)].map((m) => m[0]);
  assert.equal(items.length, 36);
  assert.ok(html.indexOf('/blog/hstech-michael-burry-commentary/') < html.indexOf('/blog/hk-auction-pos-cas-vcm-guide/'));
  const card = (slug) => items.find((item) => item.includes(`/blog/${slug}/`));
  assert.match(card('hstech-michael-burry-commentary'), /data-topic="市場評論"/);
  assert.match(card('hstech-michael-burry-commentary'), /data-topic="恒生科技指數"/);
  assert.match(card('dow-jones-djia-constituents-weights'), /data-topic="道瓊斯指數"/);
  assert.match(card('sp500-constituents-weights'), /data-topic="標普500"/);
  assert.match(card('hsi-constituents-weights'), /data-topic="恒生指數"/);
  assert.doesNotMatch(card('hsi-constituents-weights'), /data-topic="恒生科技指數"/);
  assert.match(card('hstech-constituents-weights'), /data-topic="恒生科技指數"/);
  assert.doesNotMatch(card('hstech-constituents-weights'), /data-topic="恒生指數"/);
  assert.match(card('qqq-nasdaq-100-constituents-weights'), /data-topic="美股"/);
  assert.match(card('qqq-nasdaq-100-constituents-weights'), /data-topic="ETF"/);
  assert.match(card('qqq-nasdaq-100-constituents-weights'), /data-topic="納斯達克100"/);
  assert.doesNotMatch(card('qqq-nasdaq-100-constituents-weights'), /data-topic="港股"|data-topic="恒生指數"/);
  assert.match(card('hscei-constituents-weights'), /data-topic="恒生國企指數"/);
  assert.match(card('sox-semiconductor-constituents-weights'), /data-topic="費城半導體"/);
  assert.match(card('russell-2000-iwm-constituents-weights'), /data-topic="羅素2000"/);
  assert.match(card('nikkei-225-constituents-weights'), /data-topic="日經225"/);
  assert.match(card('csi-300-constituents-weights'), /data-topic="滬深300"/);
  assert.match(card('ftse-china-a50-constituents-weights'), /data-topic="富時中國A50"/);
  assert.match(card('ftse-china-a50-constituents-weights'), /data-topic="A股"/);
  assert.doesNotMatch(card('ftse-china-a50-constituents-weights'), /data-topic="滬深300"/);
  assert.match(card('vix-volatility-index-guide'), /data-topic="VIX"/);
  assert.match(card('vix-volatility-index-guide'), /data-topic="美股"/);
  assert.doesNotMatch(card('vix-volatility-index-guide'), /data-topic="ETF"/);
  assert.match(card('taiex-constituents-weights'), /data-topic="台灣加權指數"/);
  assert.match(card('taiex-constituents-weights'), /data-topic="台股"/);
  assert.match(card('kospi-constituents-weights'), /data-topic="KOSPI"/);
  assert.match(card('kospi-constituents-weights'), /data-topic="韓股"/);
  assert.match(card('msci-world-constituents-weights'), /data-topic="MSCI世界"/);
  assert.match(card('msci-world-constituents-weights'), /data-topic="全球"/);
  assert.doesNotMatch(card('msci-world-constituents-weights'), /data-topic="美股"/);
  assert.doesNotMatch(html, /<li class="post-item"[^>]*\shidden/);
  const posts = loadPosts(join(root, 'blog/posts'));
  for (const post of posts) {
    const search = postSearchText(post).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    assert.ok(html.includes(`data-search="${search}"`), post.slug);
  }
  const asEntry = (post) => ({ topics: post.topics, search: postSearchText(post) });
  const hsiPost = posts.find((post) => post.slug === 'hsi-constituents-weights');
  const techPost = posts.find((post) => post.slug === 'hstech-constituents-weights');
  const qqqPost = posts.find((post) => post.slug === 'qqq-nasdaq-100-constituents-weights');
  const spPost = posts.find((post) => post.slug === 'sp500-constituents-weights');
  const djPost = posts.find((post) => post.slug === 'dow-jones-djia-constituents-weights');
  assert.deepEqual(spPost.topics, ['指數拆解', '美股', 'ETF', '標普500']);
  assert.deepEqual(djPost.topics, ['指數拆解', '美股', 'ETF', '道瓊斯指數']);
  assert.deepEqual(qqqPost.topics, ['指數拆解', '美股', 'ETF', '納斯達克100']);
  assert.equal(postMatches(asEntry(spPost), { q: 'SPY' }), true);
  assert.equal(postMatches(asEntry(djPost), { q: 'SPY' }), false);
  assert.equal(postMatches(asEntry(djPost), { topic: '道瓊斯指數', q: 'DIA' }), true);
  assert.equal(postMatches(asEntry(spPost), { topic: '標普500', q: '503' }), true);
  assert.equal(postMatches(asEntry(hsiPost), { topic: '指數拆解', q: '95' }), true);
  assert.equal(postMatches(asEntry(techPost), { topic: '指數拆解', q: '95' }), false);
  assert.equal(postMatches(asEntry(techPost), { topic: '指數拆解', q: '擴容' }), true);
  assert.equal(postMatches(asEntry(hsiPost), { topic: '恒生指數', q: '擴容' }), false);
  assert.equal(postMatches(asEntry(techPost), { q: 'HSTECH' }), true);
  assert.equal(postMatches(asEntry(hsiPost), { q: 'HSTECH' }), false);
  assert.equal(postMatches(asEntry(qqqPost), { q: 'HSTECH' }), false);
  assert.equal(postMatches(asEntry(hsiPost), { topic: '權重與調整' }), true);
  assert.equal(postMatches(asEntry(techPost), { topic: '權重與調整' }), true);
  assert.equal(postMatches(asEntry(qqqPost), { topic: '美股', q: 'QQQ' }), true);
  assert.equal(postMatches(asEntry(qqqPost), { topic: 'ETF', q: '3455' }), true);
  assert.equal(postMatches(asEntry(qqqPost), { topic: '納斯達克100' }), true);
  assert.equal(postMatches(asEntry(hsiPost), { topic: '美股' }), false);
  assert.equal(postMatches(asEntry(techPost), { topic: 'ETF' }), false);
  assert.match(html, new RegExp(H1));
  assert.match(html, /恒生科技指數成分股與權重拆解：2026年12月7日擴容至50隻完整名單/);
  assert.match(html, /美股 QQQ 成分股：納斯達克100指數成份股與權重拆解/);
  const types = typesOf(jsonLdBlocks(html)[0]);
  assert.ok(types.includes('CollectionPage') && types.includes('Blog'));
  assert.ok(types.includes('BreadcrumbList'));
  assert.ok(types.includes('Organization'));
  assert.deepEqual(jsonLdBlocks(html)[0]['@graph'].find((node) => node['@type'] === 'Organization').sameAs, [
    'https://www.instagram.com/news_chart/',
    'https://www.threads.com/@news_chart',
    'https://www.facebook.com/profile.php?id=61598150613108',
    'https://www.youtube.com/@news-chart',
    'https://newschart.substack.com/',
  ]);
  assert.doesNotMatch(html, /FAQPage|adrnnng-site|twitter:site/);
  assert.doesNotMatch(html, BANNED);
});

async function writeFixturePost(dir, slug, extra = {}) {
  const folder = join(dir, slug);
  await mkdir(folder, { recursive: true });
  await writeFile(join(folder, 'body.html'), '<p>x</p>');
  await writeFile(join(folder, 'post.json'), JSON.stringify({
    slug,
    title: `${slug} title`,
    headline: `${slug} headline`,
    description: `${slug} description`,
    summary: `${slug} summary`,
    publishedAt: '2026-12-01',
    updatedAt: '2026-12-01',
    category: '港股專題',
    tags: ['關鍵字'],
    readingMinutes: 3,
    breadcrumb: slug,
    faq: [],
    scripts: [],
    ...extra,
  }));
}

test('topics are optional string arrays and a new topic extends the index without a template edit', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'blog-topics-'));
  try {
    await writeFixturePost(dir, 'kept', { topics: ['  新主題甲  ', '港股'], keywords: ['SpecialKeyword'] });
    await writeFixturePost(dir, 'plain', {});
    await writeFixturePost(dir, 'hidden', { draft: true, topics: ['草稿主題'] });
    const posts = loadPosts(dir);
    assert.deepEqual(posts.find((post) => post.slug === 'kept').topics, ['新主題甲', '港股']);
    assert.deepEqual(posts.find((post) => post.slug === 'kept').keywords, ['SpecialKeyword']);
    assert.deepEqual(posts.find((post) => post.slug === 'plain').topics, []);
    assert.equal(posts.some((post) => post.slug === 'hidden'), false);
    assert.deepEqual(topicCatalog(posts), [{ name: '新主題甲', count: 1 }, { name: '港股', count: 1 }]);
    assert.ok(postSearchText(posts.find((post) => post.slug === 'kept')).includes('specialkeyword'));
    const html = renderIndex({
      title: 'T', name: 'N', description: 'D', dek: 'dek', kicker: 'k', h1: 'Blog',
      ogImage: 'https://news-chart.com/assets/brand/og-image.png', postsPerPage: 24,
    }, posts, registry);
    assert.match(html, /data-topic="新主題甲" aria-pressed="false">新主題甲 <span class="pill-n">1<\/span>/);
    assert.match(html, /href="\/blog\/kept\/"/);
    assert.match(html, /href="\/blog\/plain\/"/);
    assert.doesNotMatch(html, /草稿主題/);
    assert.doesNotMatch(html, /<li class="post-item"[^>]*\shidden/);
    assert.equal((html.match(/class="post-item"/g) || []).length, 2);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('malformed topics and keywords fail the blog loader', async () => {
  for (const [label, topics] of [
    ['string', '港股'],
    ['empty', ['']],
    ['blank', ['   ']],
    ['number', [1]],
    ['duplicate', ['港股', '港股']],
  ]) {
    const dir = await mkdtemp(join(tmpdir(), 'blog-bad-topics-'));
    try {
      await writeFixturePost(dir, 'bad', { topics });
      assert.throws(() => loadPosts(dir), /topics/, label);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }
  const dir = await mkdtemp(join(tmpdir(), 'blog-bad-keywords-'));
  try {
    await writeFixturePost(dir, 'bad', { keywords: 'hstech' });
    assert.throws(() => loadPosts(dir), /keywords/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('the HSI article keeps the approved head, 95 constituents, and article schema', () => {
  const html = read(ARTICLE);
  assert.match(html, /<html lang="zh-Hant-HK">/);
  assert.match(html, new RegExp(`<title>${TITLE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}<\\/title>`));
  assert.match(html, new RegExp(`<h1>${H1}<\\/h1>`));
  assert.match(html, new RegExp(`<meta name="description" content="${DESC.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}">`));
  assert.match(html, new RegExp(`<link rel="canonical" href="${CANON}">`));
  assert.match(html, new RegExp(`property="og:url" content="${CANON}"`));
  assert.match(html, /property="og:type" content="article"/);
  assert.match(html, /property="og:locale" content="zh_HK"/);
  assert.match(html, new RegExp(`property="og:title" content="${TITLE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`));
  assert.match(html, new RegExp(`name="twitter:description" content="${DESC.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`));
  assert.match(html, /href="\/assets\/brand\/favicon\.svg\?v=nc-2026-11-13"/);
  assert.match(html, /src="\/assets\/js\/site\.js"/);
  assert.match(html, /src="\/assets\/js\/blog\.js"/);
  assert.match(html, /src="\/blog\/hsi-constituents-weights\/hsi\.js"/);
  assert.match(html, /href="\/assets\/css\/blog\.css"/);
  assert.doesNotMatch(html, /data:image/);
  assert.match(html, /港股美股早報，每朝 9 點前/);
  assert.doesNotMatch(html, BANNED);
  assert.doesNotMatch(html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, ''), /threads\.net|twitter\.com|\/x\.com/i);
  const org = jsonLdBlocks(html)[0]['@graph'].find((node) => node['@type'] === 'Organization');
  assert.equal(org['@id'], 'https://news-chart.com/#organization');
  assert.deepEqual(org.sameAs, [
    'https://www.instagram.com/news_chart/',
    'https://www.threads.com/@news_chart',
    'https://www.facebook.com/profile.php?id=61598150613108',
    'https://www.youtube.com/@news-chart',
    'https://newschart.substack.com/',
  ]);
  const codes = [...html.matchAll(/data-code="(\d{4})"/g)].map((m) => m[1]);
  assert.equal(codes.length, 95);
  assert.equal(new Set(codes).size, 95);
  assert.equal((html.match(/data-changed="1"/g) || []).length, 13);
  assert.equal((html.match(/class="pill-faf"/g) || []).length, 13);
  assert.match(html, /class="cell-wrap"/);
  assert.doesNotMatch(html, /<t[dh] class="wrap"/);
  assert.match(html, /class="table-wrap hsi-scroll"/);
  assert.match(html, /class="dpill up">\+0\.63%/);
  assert.match(html, /class="dpill down">-0\.25%/);
  assert.match(html, /class="dpill up">\+1\.28%/);
  const graph = jsonLdBlocks(html)[0];
  const types = typesOf(graph);
  assert.deepEqual(types.filter((t) => ['Article', 'BreadcrumbList', 'FAQPage'].includes(t)).sort(), ['Article', 'BreadcrumbList', 'FAQPage']);
  const article = graph['@graph'].find((n) => n['@type'] === 'Article');
  assert.equal(article.headline, H1);
  assert.equal(article.description, DESC);
  assert.equal(article.inLanguage, 'zh-Hant-HK');
  assert.equal(article.datePublished, '2026-12-01');
  assert.equal(article.author.name, 'News Chart');
  const crumbs = graph['@graph'].find((n) => n['@type'] === 'BreadcrumbList').itemListElement.map((item) => item.name);
  assert.deepEqual(crumbs, ['首頁', 'Blog', '恒生指數成分股與權重拆解']);
  const faq = graph['@graph'].find((n) => n['@type'] === 'FAQPage');
  assert.equal(faq.mainEntity.length, 6);
  assert.doesNotMatch(html, /id="adrnnng-site"|id="adrnnng-breadcrumb"|twitter:site/);
  const header = /<header\b[^>]*data-site-header[^>]*>([\s\S]*?)<\/header>/.exec(html)[1].trim();
  assert.equal(header, headerInner(registry, { path: '/blog/hsi-constituents-weights/' }).replace(/^/gm, '    ').trim());
  assert.deepEqual(TOP_NAV.map((item) => item.label), ['晨報', '港股異動', '政治人物持股動向', '策略回測', 'Blog']);
  assert.match(html, /<a href="\/blog\/" aria-current="page">Blog<\/a>/);
  assert.equal(BLOG_LINK.href, '/blog/');
});

test('shared blog css keeps the delta column visible and the review cells off the layout wrap class', () => {
  const css = read('assets/css/blog.css');
  assert.match(css, /#hsi-table td\.c-delta[\s\S]*overflow:\s*visible/);
  assert.match(css, /\.table td\.cell-wrap[\s\S]*white-space:\s*normal/);
  assert.match(css, /\.hsi-scroll[\s\S]*overflow-x:\s*auto/);
  assert.match(css, /--measure:\s*740px/);
  assert.doesNotMatch(css, /\.wrap\s*\{[^}]*white-space:\s*normal/);
  const js = read('blog/hsi-constituents-weights/hsi.js');
  assert.equal(js, read('blog/posts/hsi-constituents-weights/hsi.js'));
  assert.match(js, /const HSI95 = \[/);
  assert.equal((js.match(/"code":/g) || []).length, 95);
  const tech = read('blog/hstech-constituents-weights/hstech.js');
  assert.equal(tech, read('blog/posts/hstech-constituents-weights/hstech.js'));
  assert.equal((tech.match(/"code":/g) || []).length, 50);
  assert.equal((tech.match(/"added":true/g) || []).length, 20);
  const spx = read('blog/sp500-constituents-weights/sp500.js');
  assert.equal(spx, read('blog/posts/sp500-constituents-weights/sp500.js'));
  assert.equal((spx.match(/"ticker":/g) || []).length, 503);
  const djia = read('blog/dow-jones-djia-constituents-weights/djia.js');
  assert.equal(djia, read('blog/posts/dow-jones-djia-constituents-weights/djia.js'));
  assert.equal((djia.match(/"ticker":/g) || []).length, 30);
  assert.match(css, /#spx-table/);
  assert.match(css, /#djia-table/);
  assert.match(css, /#hstech-table/);
  assert.match(css, /#hstech-table,\s*#hsi-table \{ min-width: 0; \}|#hsi-table, #hstech-table \{ min-width: 0; \}/);
  assert.match(css, /#qqq-table td\.cell-wrap[\s\S]*white-space:\s*normal/);
  assert.doesNotMatch(css, /min-width:\s*960px/);
  assert.match(read('assets/js/blog.js'), /export function initBlog/);
  assert.doesNotMatch(read('assets/js/blog.js'), /HSI95|HSTECH50|QQQ101|calc-stock/);
  const qqq = read('blog/qqq-nasdaq-100-constituents-weights/qqq.js');
  assert.equal(qqq, read('blog/posts/qqq-nasdaq-100-constituents-weights/qqq.js'));
  assert.match(qqq, /const QQQ101 = \[/);
  assert.equal((qqq.match(/"ticker":/g) || []).length, 101);
  assert.match(qqq, /class="c-name cell-wrap"/);
  assert.match(qqq, /class="c-sec cell-wrap"/);
  assert.doesNotMatch(qqq, /class="wrap"|data:image|__QQQ101__/);
});

test('the blog builder pages posts and republishes both articles from their sources', () => {
  assert.equal(pagePosts([1, 2, 3], 2).length, 2);
  assert.deepEqual(blogDrift(root), []);
  const tech = read('blog/hstech-constituents-weights/index.html');
  assert.match(tech, /<html lang="zh-Hant-HK">/);
  assert.match(tech, /<title>恒生科技指數成分股與權重拆解｜2026年12月7日擴容至50隻 — News Chart<\/title>/);
  assert.match(tech, /<h1>恒生科技指數成分股與權重拆解：2026年12月7日擴容至50隻完整名單<\/h1>/);
  assert.match(tech, /<link rel="canonical" href="https:\/\/news-chart\.com\/blog\/hstech-constituents-weights\/">/);
  assert.match(tech, /src="\/blog\/hstech-constituents-weights\/hstech\.js"/);
  assert.match(tech, /只看 20 隻新納入/);
  assert.match(tech, /class="table-wrap const-scroll"/);
  assert.match(tech, /class="cell-wrap"/);
  assert.doesNotMatch(tech, /<t[dh] class="wrap"|data:image|min-width:\s*960px/);
  assert.doesNotMatch(tech, /id="adrnnng-site"|twitter:site/);
  const types = typesOf(jsonLdBlocks(tech)[0]);
  assert.ok(types.includes('Article') && types.includes('BreadcrumbList') && types.includes('FAQPage'));
  assert.equal((tech.match(/data-code="(\d+)"/g) || []).length, 50);
  assert.equal((tech.match(/data-added="1"/g) || []).length, 20);
  assert.match(tech, /選股池改為恒生綜合大型及中型股指數成分股/);
  assert.doesNotMatch(tech, /候選宇宙/);
  assert.equal(stampHtml(tech, { kind: 'blog' }), tech);
  const qqq = read('blog/qqq-nasdaq-100-constituents-weights/index.html');
  assert.match(qqq, /<html lang="zh-Hant-HK">/);
  assert.match(qqq, /<title>美股 QQQ 成分股：納斯達克100指數成份股與權重全覽｜QQQ vs QQQM — News Chart<\/title>/);
  assert.match(qqq, /<h1>美股 QQQ 成分股：納斯達克100指數成份股與權重拆解<\/h1>/);
  assert.match(qqq, /<link rel="canonical" href="https:\/\/news-chart\.com\/blog\/qqq-nasdaq-100-constituents-weights\/">/);
  assert.match(qqq, /property="og:url" content="https:\/\/news-chart\.com\/blog\/qqq-nasdaq-100-constituents-weights\/"/);
  assert.match(qqq, /property="og:type" content="article"/);
  assert.match(qqq, /src="\/blog\/qqq-nasdaq-100-constituents-weights\/qqq\.js"/);
  assert.match(qqq, /id="qqq-table"/);
  assert.match(qqq, /class="cell-wrap"/);
  assert.match(qqq, /class="table-wrap breakout qqq-scroll"/);
  assert.doesNotMatch(qqq, /<t[dh][^>]*class="wrap"|data:image|草案|預覽|尚未上線|preview/i);
  assert.doesNotMatch(qqq, /id="adrnnng-site"|twitter:site/);
  const qqqTypes = typesOf(jsonLdBlocks(qqq)[0]);
  assert.ok(qqqTypes.includes('Article') && qqqTypes.includes('BreadcrumbList') && qqqTypes.includes('FAQPage'));
  assert.equal(jsonLdBlocks(qqq)[0]['@graph'].find((n) => n['@type'] === 'FAQPage').mainEntity.length, 10);
  assert.equal((qqq.match(/<tr><td class="c-code">/g) || []).length, 101);
  assert.equal(stampHtml(qqq, { kind: 'blog' }), qqq);
});

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function assertArticleNav(html, { older, newer }) {
  const hero = /<header\b[^>]*class="[^"]*\bhero\b[^"]*"[^>]*>[\s\S]*?<\/header>/.exec(html);
  assert.ok(hero, 'article keeps a .hero');
  const top = /<nav class="postnav" aria-label="文章導航">([\s\S]*?)<\/nav>/.exec(html);
  assert.ok(top, 'top prev/next bar');
  if (hero[0].includes('class="byline"')) {
    assert.ok(hero[0].includes(top[0]), 'top nav sits inside .hero');
    assert.ok(hero[0].indexOf('class="byline"') < hero[0].indexOf('class="postnav"'), 'top nav is below .byline');
  } else {
    assert.ok(html.indexOf(top[0]) > hero.index + hero[0].length, 'top nav sits below .hero');
  }
  const cards = /<nav class="postnav-cards" aria-label="更多文章">([\s\S]*?)<\/nav>/.exec(html);
  assert.ok(cards, 'bottom prev/next cards');
  const slotAt = html.indexOf('<div class="nl-slot"');
  assert.ok(slotAt > cards.index, 'bottom cards sit above .nl-slot');
  if (older) {
    const href = `/blog/${older.slug}/`;
    assert.match(top[1], new RegExp(`<a class="postnav-prev" href="${href}">← 上一篇</a>`));
    assert.match(cards[1], new RegExp(`<a class="postnav-card postnav-card-prev" href="${href}"><span class="postnav-k">← 上一篇</span><span class="postnav-title">${escapeRegExp(older.breadcrumb)}</span></a>`));
    assert.match(html, new RegExp(`<link rel="prev" href="https://news-chart\\.com/blog/${older.slug}/">`));
    assert.equal((html.match(/<link rel="prev"/g) || []).length, 1);
  } else {
    assert.match(top[1], /<span class="postnav-prev is-disabled" aria-disabled="true">← 上一篇<\/span>/);
    assert.match(cards[1], /<span class="postnav-card postnav-card-prev is-disabled" aria-disabled="true"><span class="postnav-k">← 上一篇<\/span><span class="postnav-title">已是最舊一篇<\/span><\/span>/);
    assert.doesNotMatch(top[1], /<a class="postnav-prev"/);
    assert.doesNotMatch(cards[1], /<a class="postnav-card postnav-card-prev"/);
    assert.doesNotMatch(html, /<link rel="prev"/);
  }
  if (newer) {
    const href = `/blog/${newer.slug}/`;
    assert.match(top[1], new RegExp(`<a class="postnav-next" href="${href}">下一篇 →</a>`));
    assert.match(cards[1], new RegExp(`<a class="postnav-card postnav-card-next" href="${href}"><span class="postnav-k">下一篇 →</span><span class="postnav-title">${escapeRegExp(newer.breadcrumb)}</span></a>`));
    assert.match(html, new RegExp(`<link rel="next" href="https://news-chart\\.com/blog/${newer.slug}/">`));
    assert.equal((html.match(/<link rel="next"/g) || []).length, 1);
  } else {
    assert.match(top[1], /<span class="postnav-next is-disabled" aria-disabled="true">下一篇 →<\/span>/);
    assert.match(cards[1], /<span class="postnav-card postnav-card-next is-disabled" aria-disabled="true"><span class="postnav-k">下一篇 →<\/span><span class="postnav-title">已是最新一篇<\/span><\/span>/);
    assert.doesNotMatch(top[1], /<a class="postnav-next"/);
    assert.doesNotMatch(cards[1], /<a class="postnav-card postnav-card-next"/);
    assert.doesNotMatch(html, /<link rel="next"/);
  }
}

test('prev/next follows the blog index order on a middle post and both edges', () => {
  const posts = loadPosts(join(root, 'blog/posts'));
  assert.equal(posts.length, 36);
  const middleIndex = Math.floor(posts.length / 2);
  const middle = posts[middleIndex];
  assertArticleNav(read(`blog/${middle.slug}/index.html`), {
    older: posts[middleIndex + 1],
    newer: posts[middleIndex - 1],
  });
  assertArticleNav(read(`blog/${posts.at(-1).slug}/index.html`), {
    older: null,
    newer: posts.at(-2),
  });
  assertArticleNav(read(`blog/${posts[0].slug}/index.html`), {
    older: posts[1],
    newer: null,
  });
  assert.equal((read(INDEX).match(/class="postnav"/g) || []).length, 0);
});

const NIKKEI_DESC = '拆解日經225點樣用價格加權、PAF（推定面值調整係數）同除數計算，並列出截至 2026 年 11 月 30 日全部 225 隻成分股與權重。資料來自日本經濟新聞社官方權重、PAF 與 2026 年 10 月定期檢討，並對照日經225 vs TOPIX，以及 3153、1321、1329、3160、EWJ 等 ETF。';

const NEW_POSTS = [
  'ftse-china-a50-constituents-weights',
  'vix-volatility-index-guide',
  'taiex-constituents-weights',
  'kospi-constituents-weights',
  'msci-world-constituents-weights',
];

test('posts 11–15 keep their own descriptions and do not cross-link each other', () => {
  const descriptions = NEW_POSTS.map((slug) => JSON.parse(read(`blog/posts/${slug}/post.json`)).description);
  assert.equal(new Set(descriptions).size, descriptions.length);
  for (const [index, slug] of NEW_POSTS.entries()) {
    const html = read(`blog/${slug}/index.html`);
    const description = descriptions[index];
    assert.equal((html.match(/<meta name="description" content="([^"]*)">/) || [])[1], description, slug);
    assert.equal((html.match(/property="og:description" content="([^"]*)"/) || [])[1], description, slug);
    assert.equal((html.match(/name="twitter:description" content="([^"]*)"/) || [])[1], description, slug);
    assert.equal(jsonLdBlocks(html)[0]['@graph'].find((node) => node['@type'] === 'Article').description, description, slug);
    assert.match(html, /<nav class="postnav" aria-label="文章導航">/);
    assert.match(html, /<nav class="postnav-cards" aria-label="更多文章">/);
    assert.match(html, /class="table sources"/);
    assert.doesNotMatch(html, /草案預覽|尚未上線|Local preview|Not published|preview/i, slug);
    const body = read(`blog/posts/${slug}/body.html`);
    for (const other of NEW_POSTS) {
      if (other === slug) continue;
      assert.doesNotMatch(body, new RegExp(`/blog/${other}/`), `${slug} links ${other}`);
    }
  }
});

const PLAYBOOK = [
  'hk-stock-connect-southbound-guide',
  'hk-adr-black-futures-guide',
  'hk-stock-ex-dividend-tax-guide',
  'hk-stock-trading-fees-guide',
  'hk-warrants-cbbc-guide',
];

test('posts 16–20 keep their descriptions, calculators, and FAQ schema', () => {
  const descriptions = PLAYBOOK.map((slug) => JSON.parse(read(`blog/posts/${slug}/post.json`)).description);
  assert.equal(new Set(descriptions).size, descriptions.length);
  for (const [index, slug] of PLAYBOOK.entries()) {
    const html = read(`blog/${slug}/index.html`);
    const meta = JSON.parse(read(`blog/posts/${slug}/post.json`));
    const description = descriptions[index];
    assert.equal((html.match(/<meta name="description" content="([^"]*)">/) || [])[1], description, slug);
    assert.equal((html.match(/property="og:description" content="([^"]*)"/) || [])[1], description, slug);
    assert.equal((html.match(/name="twitter:description" content="([^"]*)"/) || [])[1], description, slug);
    const graph = jsonLdBlocks(html)[0]['@graph'];
    assert.equal(graph.find((node) => node['@type'] === 'Article').description, description, slug);
    assert.equal(graph.find((node) => node['@type'] === 'FAQPage').mainEntity.length, meta.faq.length, slug);
    assert.ok(typesOf(jsonLdBlocks(html)[0]).includes('BreadcrumbList'), slug);
    assert.match(html, /<nav class="postnav" aria-label="文章導航">/);
    assert.match(html, /<nav class="postnav-cards" aria-label="更多文章">/);
    assert.match(html, /class="hk-playbook"/);
    assert.match(html, new RegExp(`src="/blog/${slug}/${meta.scripts[0]}"`));
    assert.doesNotMatch(html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, ''), /草案預覽|尚未上線|Local preview|Not published|ADRRR|News Lab|V14 Capital|爭取|threads\.net/i, slug);
    assert.deepEqual(jsonLdBlocks(html)[0]['@graph'].find((node) => node['@type'] === 'Organization').sameAs, [
      'https://www.instagram.com/news_chart/',
      'https://www.threads.com/@news_chart',
      'https://www.facebook.com/profile.php?id=61598150613108',
      'https://www.youtube.com/@news-chart',
      'https://newschart.substack.com/',
    ], slug);
    assert.doesNotMatch(read(`blog/posts/${slug}/body.html`), /data:image|nav-toggle/, slug);
  }
  assert.match(read('blog/posts/hk-stock-connect-southbound-guide/body.html'), /id="checker"/);
  assert.match(read('blog/posts/hk-adr-black-futures-guide/body.html'), /id="calc-adr"/);
  assert.match(read('blog/posts/hk-stock-ex-dividend-tax-guide/body.html'), /id="calc-dps"/);
  assert.match(read('blog/posts/hk-stock-trading-fees-guide/body.html'), /id="fee-breakdown"/);
  assert.match(read('blog/posts/hk-warrants-cbbc-guide/body.html'), /id="cbbc-calc"/);
  assert.match(read('blog/posts/hk-auction-pos-cas-vcm-guide/body.html'), /id="slot-tool"/);
  assert.match(read('blog/posts/hk-ipo-grey-market-fini-guide/body.html'), /id="calc-box"/);
  assert.match(read('blog/posts/hk-short-selling-ratio-guide/body.html'), /id="short-diag"/);
  assert.match(read('blog/posts/hk-tick-size-odd-lots-rights-issue-guide/body.html'), /id="tick-calc"/);
  assert.match(read('blog/posts/hk-etf-high-dividend-guide/body.html'), /id="etf-table"/);
  assert.match(read('blog/index.html'), /港股實戰/);
  assert.match(read('blog/index.html'), /<h1>Blog<\/h1>/);
});

const BURRY_PARAGRAPHS = [
  '《The Big Short》主角 Michael Burry 早前做空美國科技股大賺一筆後，日前在其社交媒體和 Substack 大舉唱好恆生科技指數。指數成份股內，點名最看好京東 (9618 HK)、京東物流 (2618 HK) 及美團 (3690 HK)。',
  '年中AI 硬件股爆升後，近期從高位回落不少，資金短期內未必會急於再「接飛刀」。股票不景卻不防礙AI 繼續融入大眾日常生活，無論是工作、生活瑣事，甚至臨睡前跟 Gemini 談心，已經無人會懷疑 AI 的威力。',
  '當 AI 普及到街頭巷尾，海量生成圖片同短片充斥著大家的日常，甚至有人笑言每半小時就有一款新的記帳或卡路里追蹤 App 誕生——老實說，世界真的需要多一個幫你計今日食了幾多卡路里的 App 嗎？',
  '市場開始醒覺，AI 的價值未必在於無限量製造重複的「應用」，而是幫現有業務提質增效。沿著這個邏輯，傳統科技股反而有機會接力，繼 AI 硬件產業鏈之後，成為下一個真正靠 AI 賺錢的板塊。',
  '恒生科指雲集的，正正是這批手握龐大流量的平台型科技股。年初市場亢奮時，這批「舊派」科網股自然不夠性感；但經歷過幾個月的市場洗禮，加上加息步伐加快，資金由「聽故事」回歸到睇「當下變現能力」，其實再合理不過——畢竟在息口高企的年代，現金流永遠比願景實際。',
];

test('the Burry HSTECH column keeps the approved copy, self canonical, and no FAQ', () => {
  const slug = 'hstech-michael-burry-commentary';
  const html = read(`blog/${slug}/index.html`);
  const title = 'Michael Burry 唱好恒生科技指數｜點名京東、京東物流與美團 — News Chart';
  const canonical = `https://news-chart.com/blog/${slug}/`;
  assert.match(html, new RegExp(`<title>${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}</title>`));
  assert.match(html, new RegExp(`<link rel="canonical" href="${canonical}">`));
  assert.match(html, new RegExp(`property="og:url" content="${canonical}"`));
  assert.doesNotMatch(html, /FAQPage|預覽|草稿|草案|尚未上線|preview|draft/i);
  const published = [...html.matchAll(/<div class="prose" id="column">([\s\S]*?)<\/div>/g)][0][1];
  const paragraphs = [...published.matchAll(/<p>([\s\S]*?)<\/p>/g)].map((match) => match[1]);
  assert.deepEqual(paragraphs, BURRY_PARAGRAPHS);
  const source = [...read(`blog/posts/${slug}/body.html`).matchAll(/<div class="prose" id="column">([\s\S]*?)<\/div>/g)][0][1];
  assert.deepEqual([...source.matchAll(/<p>([\s\S]*?)<\/p>/g)].map((match) => match[1]), BURRY_PARAGRAPHS);
  assert.equal(JSON.parse(read(`blog/posts/${slug}/post.json`)).faq.length, 0);
  assert.equal(jsonLdBlocks(html)[0]['@graph'].some((node) => node['@type'] === 'FAQPage'), false);
  assert.match(read('blog/index.html'), new RegExp(`/blog/${slug}/`));
  assert.match(read('sitemap-pages.xml'), new RegExp(`<loc>${canonical}</loc>`));
  assert.doesNotMatch(read('blog/hstech-constituents-weights/index.html'), new RegExp(`/blog/${slug}/`));
  assert.doesNotMatch(read('blog/posts/hstech-constituents-weights/body.html'), new RegExp(`/blog/${slug}/`));
});

test('nikkei description drops the stray Dow Jones source sentence', () => {
  const html = read('blog/nikkei-225-constituents-weights/index.html');
  assert.equal((html.match(/<meta name="description" content="([^"]*)">/) || [])[1], NIKKEI_DESC);
  assert.equal((html.match(/property="og:description" content="([^"]*)"/) || [])[1], NIKKEI_DESC);
  assert.equal((html.match(/name="twitter:description" content="([^"]*)"/) || [])[1], NIKKEI_DESC);
  const article = jsonLdBlocks(html)[0]['@graph'].find((node) => node['@type'] === 'Article');
  assert.equal(article.description, NIKKEI_DESC);
  assert.doesNotMatch(html, /State Street 官方持倉及 S&amp;P Dow Jones Indices/);
  assert.equal(JSON.parse(read('blog/posts/nikkei-225-constituents-weights/post.json')).description, NIKKEI_DESC);
});

test('sitemap lists both blog URLs and seo-meta leaves their JSON-LD untouched', async () => {
  const locs = extractLocs(read('sitemap-pages.xml'));
  assert.ok(locs.includes('https://news-chart.com/blog/'));
  assert.ok(locs.includes('https://news-chart.com/blog/hsi-constituents-weights/'));
  const built = extractLocs(buildSitemaps(root).files['sitemap-pages.xml']);
  assert.ok(built.includes('https://news-chart.com/blog/'));
  assert.ok(built.includes('https://news-chart.com/blog/hsi-constituents-weights/'));
  assert.ok(locs.includes('https://news-chart.com/blog/hstech-constituents-weights/'));
  assert.ok(built.includes('https://news-chart.com/blog/hstech-constituents-weights/'));
  assert.ok(locs.includes('https://news-chart.com/blog/qqq-nasdaq-100-constituents-weights/'));
  assert.ok(built.includes('https://news-chart.com/blog/qqq-nasdaq-100-constituents-weights/'));
  assert.ok(locs.includes('https://news-chart.com/blog/sp500-constituents-weights/'));
  assert.ok(built.includes('https://news-chart.com/blog/sp500-constituents-weights/'));
  assert.ok(locs.includes('https://news-chart.com/blog/dow-jones-djia-constituents-weights/'));
  assert.ok(built.includes('https://news-chart.com/blog/dow-jones-djia-constituents-weights/'));
  for (const slug of ['hscei-constituents-weights', 'sox-semiconductor-constituents-weights', 'russell-2000-iwm-constituents-weights', 'nikkei-225-constituents-weights', 'csi-300-constituents-weights', 'ftse-china-a50-constituents-weights', 'vix-volatility-index-guide', 'taiex-constituents-weights', 'kospi-constituents-weights', 'msci-world-constituents-weights', 'hk-stock-connect-southbound-guide', 'hk-adr-black-futures-guide', 'hk-stock-ex-dividend-tax-guide', 'hk-stock-trading-fees-guide', 'hk-warrants-cbbc-guide', 'hk-auction-pos-cas-vcm-guide', 'hk-ipo-grey-market-fini-guide', 'hk-short-selling-ratio-guide', 'hk-tick-size-odd-lots-rights-issue-guide', 'hk-etf-high-dividend-guide', 'hstech-michael-burry-commentary', 'nasdaq-golden-dragon-china-constituents-weights', 'hsci-constituents-weights', 'sse-composite-index-guide', 'msci-emerging-markets-constituents-weights', 'nifty-50-constituents-weights', 'euro-stoxx-50-constituents-weights', 'ftse-100-constituents-weights', 'sti-straits-times-index-constituents-weights', 'dxy-us-dollar-index-guide', 'us-10y-treasury-yield-guide']) {
    assert.ok(locs.includes(`https://news-chart.com/blog/${slug}/`), slug);
    assert.ok(built.includes(`https://news-chart.com/blog/${slug}/`), slug);
  }
  assert.ok(!built.some((loc) => loc.includes('/blog/posts')));
  assert.equal(isHandAuthoredBlog('blog/index.html'), true);
  assert.equal(isHandAuthoredBlog('blog/hsi-constituents-weights/index.html'), true);
  assert.equal(isHandAuthoredBlog('index.html'), false);

  const article = read(ARTICLE);
  const index = read(INDEX);
  assert.equal(stampHtml(article, { kind: 'blog' }), article);
  assert.equal(stampHtml(index, { kind: 'blog' }), index);
  const stampedAsSection = stampHtml(article, { kind: 'section', crumb: 'Blog', url: CANON });
  assert.match(stampedAsSection, /id="adrnnng-site"/);
  assert.notEqual(stampedAsSection, article);

  const dir = await mkdtemp(join(tmpdir(), 'adrnnng-blog-'));
  try {
    for (const rel of ['index.html', INDEX, ARTICLE, 'blog/hstech-constituents-weights/index.html', 'blog/qqq-nasdaq-100-constituents-weights/index.html', '404.html']) {
      const abs = join(dir, rel);
      await mkdir(dirname(abs), { recursive: true });
      await writeFile(abs, rel === 'index.html' ? '<html><head><title>Home</title></head><body></body></html>' : read(rel));
    }
    stampSite(dir);
    assert.equal(await readFile(join(dir, ARTICLE), 'utf8'), article);
    assert.equal(await readFile(join(dir, INDEX), 'utf8'), index);
    assert.equal(await readFile(join(dir, 'blog/hstech-constituents-weights/index.html'), 'utf8'), read('blog/hstech-constituents-weights/index.html'));
    const home = await readFile(join(dir, 'index.html'), 'utf8');
    assert.match(home, /id="adrnnng-site"/);
    assert.doesNotMatch(home, /FAQPage/);
    const pages = buildSitemaps(dir).files['sitemap-pages.xml'];
    assert.match(pages, /https:\/\/news-chart\.com\/blog\/</);
    assert.match(pages, /https:\/\/news-chart\.com\/blog\/hsi-constituents-weights\//);
    assert.match(pages, /https:\/\/news-chart\.com\/blog\/hstech-constituents-weights\//);
    assert.match(pages, /https:\/\/news-chart\.com\/blog\/qqq-nasdaq-100-constituents-weights\//);
    assert.equal(await readFile(join(dir, 'blog/qqq-nasdaq-100-constituents-weights/index.html'), 'utf8'), read('blog/qqq-nasdaq-100-constituents-weights/index.html'));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('assemble-deploy copies blog pages without rewriting their approved meta', async () => {
  const news = await mkdtemp(join(tmpdir(), 'adrnnng-blog-news-'));
  const out = await mkdtemp(join(tmpdir(), 'adrnnng-blog-out-'));
  try {
    await writeFile(join(news, 'index.html'), '<html><head><title>Archive</title></head></html>');
    await exec('bash', ['scripts/assemble-deploy.sh', out, '--news', news], { cwd: root });
    const article = await readFile(join(out, ARTICLE), 'utf8');
    const index = await readFile(join(out, INDEX), 'utf8');
    assert.equal(article, read(ARTICLE));
    assert.equal(index, read(INDEX));
    assert.match(article, /"@type": "FAQPage"/);
    assert.match(article, /"@type": "Article"/);
    assert.doesNotMatch(article, /id="adrnnng-site"|twitter:site/);
    assert.match(index, /"CollectionPage"/);
    assert.match(index, /"Blog"/);
    const pages = await readFile(join(out, 'sitemap-pages.xml'), 'utf8');
    assert.match(pages, /<loc>https:\/\/news-chart\.com\/blog\/<\/loc>/);
    assert.match(pages, /<loc>https:\/\/news-chart\.com\/blog\/hsi-constituents-weights\/<\/loc>/);
    assert.match(pages, /<loc>https:\/\/news-chart\.com\/blog\/hstech-constituents-weights\/<\/loc>/);
    assert.match(pages, /<loc>https:\/\/news-chart\.com\/blog\/qqq-nasdaq-100-constituents-weights\/<\/loc>/);
    assert.match(pages, /<loc>https:\/\/news-chart\.com\/blog\/sp500-constituents-weights\/<\/loc>/);
    assert.match(pages, /<loc>https:\/\/news-chart\.com\/blog\/dow-jones-djia-constituents-weights\/<\/loc>/);
    assert.match(pages, /<loc>https:\/\/news-chart\.com\/blog\/hscei-constituents-weights\/<\/loc>/);
    assert.match(pages, /<loc>https:\/\/news-chart\.com\/blog\/sox-semiconductor-constituents-weights\/<\/loc>/);
    assert.match(pages, /<loc>https:\/\/news-chart\.com\/blog\/russell-2000-iwm-constituents-weights\/<\/loc>/);
    assert.match(pages, /<loc>https:\/\/news-chart\.com\/blog\/nikkei-225-constituents-weights\/<\/loc>/);
    assert.match(pages, /<loc>https:\/\/news-chart\.com\/blog\/csi-300-constituents-weights\/<\/loc>/);
    assert.match(pages, /<loc>https:\/\/news-chart\.com\/blog\/ftse-china-a50-constituents-weights\/<\/loc>/);
    assert.match(pages, /<loc>https:\/\/news-chart\.com\/blog\/vix-volatility-index-guide\/<\/loc>/);
    assert.match(pages, /<loc>https:\/\/news-chart\.com\/blog\/taiex-constituents-weights\/<\/loc>/);
    assert.match(pages, /<loc>https:\/\/news-chart\.com\/blog\/kospi-constituents-weights\/<\/loc>/);
    assert.match(pages, /<loc>https:\/\/news-chart\.com\/blog\/msci-world-constituents-weights\/<\/loc>/);
    assert.match(pages, /<loc>https:\/\/news-chart\.com\/blog\/hk-stock-connect-southbound-guide\/<\/loc>/);
    assert.match(pages, /<loc>https:\/\/news-chart\.com\/blog\/hk-adr-black-futures-guide\/<\/loc>/);
    assert.match(pages, /<loc>https:\/\/news-chart\.com\/blog\/hk-stock-ex-dividend-tax-guide\/<\/loc>/);
    assert.match(pages, /<loc>https:\/\/news-chart\.com\/blog\/hk-stock-trading-fees-guide\/<\/loc>/);
    assert.match(pages, /<loc>https:\/\/news-chart\.com\/blog\/hk-warrants-cbbc-guide\/<\/loc>/);
    assert.match(pages, /<loc>https:\/\/news-chart\.com\/blog\/hk-auction-pos-cas-vcm-guide\/<\/loc>/);
    assert.match(pages, /<loc>https:\/\/news-chart\.com\/blog\/hk-ipo-grey-market-fini-guide\/<\/loc>/);
    assert.match(pages, /<loc>https:\/\/news-chart\.com\/blog\/hk-short-selling-ratio-guide\/<\/loc>/);
    assert.match(pages, /<loc>https:\/\/news-chart\.com\/blog\/hk-tick-size-odd-lots-rights-issue-guide\/<\/loc>/);
    assert.match(pages, /<loc>https:\/\/news-chart\.com\/blog\/hk-etf-high-dividend-guide\/<\/loc>/);
    assert.match(pages, /<loc>https:\/\/news-chart\.com\/blog\/hstech-michael-burry-commentary\/<\/loc>/);
    assert.doesNotMatch(pages, /blog\/posts/);
    const techOut = await readFile(join(out, 'blog/hstech-constituents-weights/index.html'), 'utf8');
    assert.equal(techOut, read('blog/hstech-constituents-weights/index.html'));
    assert.doesNotMatch(techOut, /id="adrnnng-site"|twitter:site|候選宇宙/);
    const qqqOut = await readFile(join(out, 'blog/qqq-nasdaq-100-constituents-weights/index.html'), 'utf8');
    assert.equal(qqqOut, read('blog/qqq-nasdaq-100-constituents-weights/index.html'));
    assert.doesNotMatch(qqqOut, /id="adrnnng-site"|twitter:site|data:image|草案|預覽|尚未上線/);
    assert.match(await readFile(join(out, 'index.html'), 'utf8'), /href="\/blog\/">Blog<\/a>/);
  } finally {
    await rm(news, { recursive: true, force: true });
    await rm(out, { recursive: true, force: true });
  }
});

test('blog HTML stays indexable when a sitewide noindex rule is prepended', () => {
  const text = `/*\n  X-Robots-Tag: noindex, nofollow\n${read('_headers')}`;
  for (const path of ['/blog', '/blog/', '/blog/index.html', '/blog/hsi-constituents-weights/', '/blog/hsi-constituents-weights/index.html', '/blog/hstech-constituents-weights/', '/blog/hstech-constituents-weights/index.html', '/blog/qqq-nasdaq-100-constituents-weights/', '/blog/qqq-nasdaq-100-constituents-weights/index.html', '/blog/sp500-constituents-weights/', '/blog/sp500-constituents-weights/index.html', '/blog/dow-jones-djia-constituents-weights/', '/blog/dow-jones-djia-constituents-weights/index.html']) {
    assert.equal(applyHeaders(text, path).get('x-robots-tag'), null, path);
  }
});

const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.ico': 'image/x-icon', '.xml': 'application/xml',
};

async function chromePath() {
  for (const path of [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'].filter(Boolean)) {
    try { await stat(path); return path; } catch { /* next */ }
  }
  return '';
}

function serve() {
  const server = createServer(async (req, res) => {
    try {
      let rel = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
      if (rel.endsWith('/')) rel += 'index.html';
      const abs = normalize(join(root, rel));
      if (!abs.startsWith(root)) return void res.writeHead(403).end();
      const body = await readFile(abs);
      res.writeHead(200, { 'content-type': types[extname(abs)] || 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

test('S&P 500 and DJIA posts ship without draft wording or inline images', () => {
  for (const rel of [
    'blog/posts/sp500-constituents-weights/post.json',
    'blog/posts/sp500-constituents-weights/body.html',
    'blog/posts/sp500-constituents-weights/sp500.js',
    'blog/posts/dow-jones-djia-constituents-weights/post.json',
    'blog/posts/dow-jones-djia-constituents-weights/body.html',
    'blog/posts/dow-jones-djia-constituents-weights/djia.js',
    'blog/sp500-constituents-weights/index.html',
    'blog/dow-jones-djia-constituents-weights/index.html',
    'blog/hscei-constituents-weights/index.html',
    'blog/sox-semiconductor-constituents-weights/index.html',
    'blog/russell-2000-iwm-constituents-weights/index.html',
    'blog/nikkei-225-constituents-weights/index.html',
    'blog/csi-300-constituents-weights/index.html',
    'blog/ftse-china-a50-constituents-weights/index.html',
    'blog/vix-volatility-index-guide/index.html',
    'blog/taiex-constituents-weights/index.html',
    'blog/kospi-constituents-weights/index.html',
    'blog/msci-world-constituents-weights/index.html',
    'blog/posts/ftse-china-a50-constituents-weights/post.json',
    'blog/posts/ftse-china-a50-constituents-weights/body.html',
    'blog/posts/ftse-china-a50-constituents-weights/a50.js',
    'blog/posts/vix-volatility-index-guide/post.json',
    'blog/posts/vix-volatility-index-guide/body.html',
    'blog/posts/vix-volatility-index-guide/vix.js',
    'blog/posts/taiex-constituents-weights/post.json',
    'blog/posts/taiex-constituents-weights/body.html',
    'blog/posts/taiex-constituents-weights/taiex.js',
    'blog/posts/kospi-constituents-weights/post.json',
    'blog/posts/kospi-constituents-weights/body.html',
    'blog/posts/kospi-constituents-weights/kospi.js',
    'blog/posts/msci-world-constituents-weights/post.json',
    'blog/posts/msci-world-constituents-weights/body.html',
    'blog/posts/msci-world-constituents-weights/msci.js',
    'blog/index.html',
  ]) {
    assert.doesNotMatch(read(rel), /草案|預覽|尚未上線|data:image\//, rel);
    assert.doesNotMatch(read(rel), /Local preview only|Not published/, rel);
  }
  for (const rel of ['blog/sp500-constituents-weights/index.html', 'blog/dow-jones-djia-constituents-weights/index.html']) {
    const html = read(rel);
    assert.match(html, /<html lang="zh-Hant-HK">/);
    assert.equal((html.match(/<h1\b/g) || []).length, 1);
    const types = typesOf(jsonLdBlocks(html)[0]);
    assert.ok(types.includes('Article') && types.includes('BreadcrumbList') && types.includes('FAQPage'));
    assert.equal(jsonLdBlocks(html)[0]['@graph'].find((node) => node['@type'] === 'FAQPage').mainEntity.length, 8);
  }
});

test('blog pages fit the viewport and the delta column is fully visible', { timeout: 180000 }, async (t) => {
  const chrome = await chromePath();
  if (!chrome) throw new Error('Chrome is required. Set CHROME_PATH.');
  const server = await serve();
  const { port } = server.address();
  const profile = await mkdtemp(join(tmpdir(), 'blog-chrome-'));
  const proc = spawn(chrome, ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  let debugPort = 0;
  const ready = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('no debugging port')), 15000);
    proc.stderr.on('data', (buf) => {
      const m = String(buf).match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//);
      if (m) { debugPort = Number(m[1]); clearTimeout(timer); resolve(); }
    });
  });
  t.after(async () => {
    proc.kill('SIGKILL');
    await new Promise((resolve) => (proc.exitCode != null || proc.signalCode != null ? resolve() : proc.once('exit', resolve)));
    server.close();
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });
  await ready;

  const probe = `(() => {
    const nav = [...document.querySelectorAll('[data-site-header] .mast-r a')].map((a) => a.textContent.trim() + '>' + a.getAttribute('href'));
    const footer = [...document.querySelectorAll('[data-site-footer] a')].map((a) => a.getAttribute('href'));
    const deltas = [...document.querySelectorAll('#hsi-body .c-delta, #hstech-body .c-delta')];
    const clipped = deltas.filter((cell) => {
      const pill = cell.querySelector('.dpill');
      if (!pill) return true;
      const c = cell.getBoundingClientRect();
      const p = pill.getBoundingClientRect();
      return p.width < 1 || p.left < c.left - 0.5 || p.right > c.right + 0.5 || pill.scrollWidth > pill.clientWidth + 1;
    }).length;
    const review = document.querySelector('.review-table');
    const longCell = document.querySelector('.review-table td.cell-wrap');
    const scroller = document.querySelector('.hsi-scroll, .const-scroll, .qqq-scroll');
    const firstDelta = document.querySelector('#hsi-body .c-delta, #hstech-body .c-delta');
    const scrollerBox = scroller?.getBoundingClientRect();
    const deltaBox = firstDelta?.getBoundingClientRect();
    return {
      nav,
      footer,
      ready: document.readyState,
      scripted: document.querySelector('[data-site-header] .d')?.textContent.includes('HKT') || false,
      rows: document.querySelectorAll('#hsi-body tr, #hstech-body tr, #qqq-table tbody tr').length,
      qqqCount: document.querySelector('#qqq-table') ? (document.querySelector('#count')?.textContent || '') : '',
      qqqWraps: document.querySelectorAll('#qqq-table td.cell-wrap').length,
      qqqBadWrap: document.querySelectorAll('#qqq-table .wrap').length,
      h1: document.querySelector('h1')?.textContent || '',
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
      clipped,
      sample: document.querySelector('#hsi-body .dpill, #hstech-body .dpill')?.textContent || '',
      reviewOverflow: review ? review.scrollWidth - review.clientWidth : 0,
      longRight: longCell ? longCell.getBoundingClientRect().right : 0,
      reviewRight: review ? review.getBoundingClientRect().right : 0,
      tableScroll: scroller ? scroller.scrollWidth - scroller.clientWidth : 0,
      deltaInView: !!(scrollerBox && deltaBox && deltaBox.right <= scrollerBox.right + 1 && deltaBox.left >= scrollerBox.left - 1 && deltaBox.width > 40),
    };
  })()`;

  const topicUrl = '/blog/?topic=' + encodeURIComponent('指數拆解') + '&q=' + encodeURIComponent('擴容');
  for (const [path, width] of [['/blog/', 1280], ['/blog/', 390], [topicUrl, 1280], [topicUrl, 390], ['/blog/hsi-constituents-weights/', 1280], ['/blog/hsi-constituents-weights/', 390], ['/blog/hstech-constituents-weights/', 1280], ['/blog/hstech-constituents-weights/', 390], ['/blog/qqq-nasdaq-100-constituents-weights/', 1280], ['/blog/qqq-nasdaq-100-constituents-weights/', 390], ['/blog/sp500-constituents-weights/', 1280], ['/blog/sp500-constituents-weights/', 390], ['/blog/dow-jones-djia-constituents-weights/', 1280], ['/blog/dow-jones-djia-constituents-weights/', 390], ['/', 390]]) {
    const created = await fetch(`http://127.0.0.1:${debugPort}/json/new?${encodeURIComponent(`http://127.0.0.1:${port}${path}`)}`, { method: 'PUT' });
    const target = await created.json();
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', reject, { once: true }); });
    let id = 0;
    const pending = new Map();
    const pageErrors = [];
    const pageNotes = [];
    let loadFired = false;
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.method === 'Page.loadEventFired') loadFired = true;
      if (msg.method === 'Runtime.exceptionThrown') {
        pageErrors.push(msg.params?.exceptionDetails?.exception?.description || msg.params?.exceptionDetails?.text || 'exception');
      }
      if (msg.method === 'Runtime.consoleAPICalled' && (msg.params?.type === 'error' || msg.params?.type === 'warning')) {
        const text = (msg.params.args || []).map((arg) => arg.value || arg.description || '').join(' ');
        if (msg.params.type === 'error' && text) pageErrors.push(text);
        if (msg.params.type === 'warning' && text) pageNotes.push(text);
      }
      if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result);
      }
    });
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const msgId = ++id;
      pending.set(msgId, { resolve, reject });
      ws.send(JSON.stringify({ id: msgId, method, params }));
    });
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 800 });
    await send('Runtime.enable');
    await send('Page.enable');
    await send('Page.reload', { ignoreCache: true });
    for (let i = 0; i < 50 && !loadFired; i++) await new Promise((r) => setTimeout(r, 100));
    let s = null;
    for (let i = 0; i < 50; i++) {
      s = (await send('Runtime.evaluate', { expression: probe, returnByValue: true })).result?.value || null;
      const qqqReady = !path.includes('/qqq-nasdaq') || String(s?.qqqCount || '').includes('101 / 101');
      if (s?.scripted && s.nav?.length === 5 && s.footer?.includes('/blog/') && s.scroll <= s.client + 1 && qqqReady) break;
      await new Promise((r) => setTimeout(r, 200));
    }
    if (path.startsWith('/blog')) assert.deepEqual(pageErrors, [], `${path} ${width} console errors`);
    assert.deepEqual(s.nav, ['晨報>/news/', '港股異動>/movers/', '政治人物持股動向>/politician-tracker/', '策略回測>/backtest/', 'Blog>/blog/'], `${path} ${width} nav`);
    assert.ok(s?.footer?.includes('/blog/'), `${path} ${width} footer ready=${s?.ready} scroll=${s?.scroll}/${s?.client} hrefs=${JSON.stringify(s?.footer)} notes=${pageNotes.join(' | ')}`);
    if (s.scroll > s.client + 1) {
      const wide = (await send('Runtime.evaluate', {
        expression: `(() => { let best = null; for (const el of document.body.querySelectorAll('*')) { const w = el.getBoundingClientRect(); if (w.right > (best?.right || 0)) best = { right: Math.round(w.right), tag: el.tagName, cls: String(el.className).slice(0, 80) }; } return best; })()`,
        returnByValue: true,
      })).result.value;
      assert.ok(false, `${path} ${width} page overflow ${s.scroll} > ${s.client} widest ${JSON.stringify(wide)}`);
    }
    if (path.includes('/hstech-constituents')) {
      assert.equal(s.h1, '恒生科技指數成分股與權重拆解：2026年12月7日擴容至50隻完整名單');
      assert.equal(s.rows, 50, `${width} rows`);
      assert.equal(s.clipped, 0, `${width} clipped delta cells`);
      assert.match(s.sample, /^(?:[+-]?\d+\.\d+%|新納入)$/);
      if (width >= 1040) {
        assert.ok(s.tableScroll <= 1, `${width} constituent table still scrolls by ${s.tableScroll}`);
        assert.equal(s.deltaInView, true, `${width} delta column is outside the visible table`);
        const interact = (await send('Runtime.evaluate', {
          expression: `(() => {
            const added = document.querySelector('#only-new');
            added.checked = true;
            added.dispatchEvent(new Event('change', { bubbles: true }));
            const fresh = document.querySelectorAll('#hstech-body tr').length;
            document.querySelector('#reset').click();
            const q = document.querySelector('#q');
            q.value = '0700';
            q.dispatchEvent(new Event('input', { bubbles: true }));
            const searched = [...document.querySelectorAll('#hstech-body .c-name')].map((n) => n.textContent);
            const move = document.querySelector('#calc-move');
            move.value = '1';
            move.dispatchEvent(new Event('input', { bubbles: true }));
            return { fresh, searched, points: document.querySelector('#calc-points').textContent };
          })()`,
          returnByValue: true,
        })).result.value;
        assert.equal(interact.fresh, 20, 'new-constituent toggle keeps 20 names');
        assert.deepEqual(interact.searched, ['騰訊控股']);
        assert.equal(interact.points, '+2.94 點');
      }
      assert.ok(s.reviewOverflow <= 1, `${width} review table scrolls by ${s.reviewOverflow}`);
      assert.ok(s.longRight <= s.reviewRight + 1, `${width} long review cell escapes the table`);
    } else if (path.includes('/hsi-constituents')) {
      assert.equal(s.h1, H1);
      assert.equal(s.rows, 95, `${width} rows`);
      assert.equal(s.clipped, 0, `${width} clipped delta cells`);
      assert.match(s.sample, /^[+-]?\d+\.\d+%$/);
      if (width >= 1040) {
        assert.ok(s.tableScroll <= 1, `${width} constituent table still scrolls by ${s.tableScroll}`);
        assert.equal(s.deltaInView, true, `${width} delta column is outside the visible table`);
        const interact = (await send('Runtime.evaluate', {
          expression: `(() => {
            const q = document.querySelector('#q');
            q.value = '騰訊';
            q.dispatchEvent(new Event('input', { bubbles: true }));
            const searched = [...document.querySelectorAll('#hsi-body .c-name')].map((n) => n.textContent);
            const move = document.querySelector('#calc-move');
            move.value = '2';
            move.dispatchEvent(new Event('input', { bubbles: true }));
            const points = document.querySelector('#calc-points').textContent;
            document.querySelector('#reset').click();
            const faf = document.querySelector('#only-faf');
            faf.checked = true;
            faf.dispatchEvent(new Event('change', { bubbles: true }));
            return { searched, points, fafRows: document.querySelectorAll('#hsi-body tr').length };
          })()`,
          returnByValue: true,
        })).result.value;
        assert.deepEqual(interact.searched, ['騰訊控股'], 'search filters the constituent table');
        assert.equal(interact.points, '+36.64 點', 'calculator uses the typed move');
        assert.equal(interact.fafRows, 13, 'FAF filter keeps the 13 changed constituents');
      }
      assert.ok(s.reviewOverflow <= 1, `${width} review table scrolls by ${s.reviewOverflow}`);
      assert.ok(s.longRight <= s.reviewRight + 1, `${width} long review cell escapes the table`);
    } else if (path.includes('/qqq-nasdaq')) {
      assert.equal(s.h1, '美股 QQQ 成分股：納斯達克100指數成份股與權重拆解');
      assert.equal(s.rows, 101, `${width} rows`);
      assert.equal(s.qqqBadWrap, 0, `${width} table uses .wrap`);
      assert.equal(s.qqqWraps, 202, `${width} cell-wrap cells`);
      assert.match(s.qqqCount, /101 \/ 101/);
      if (width >= 1040) {
        assert.ok(s.tableScroll <= 1, `${width} constituent table still scrolls by ${s.tableScroll}`);
        const interact = (await send('Runtime.evaluate', {
          expression: `(() => {
            const q = document.querySelector('#q');
            q.value = 'AAPL';
            q.dispatchEvent(new Event('input', { bubbles: true }));
            const searched = [...document.querySelectorAll('#qqq-table tbody tr')].map((row) => row.querySelectorAll('.c-code')[1].textContent);
            const names = [...document.querySelectorAll('#qqq-table .c-name')].map((n) => n.textContent);
            document.querySelector('#reset').click();
            const sec = document.querySelector('#sec');
            sec.value = 'American Depository Receipt';
            sec.dispatchEvent(new Event('change', { bubbles: true }));
            const energy = [...document.querySelectorAll('#qqq-table tbody tr')].map((row) => row.querySelectorAll('.c-code')[1].textContent);
            document.querySelector('[data-sort="ticker"]').click();
            const sorted = [...document.querySelectorAll('#qqq-table tbody tr')].map((row) => row.querySelectorAll('.c-code')[1].textContent);
            document.querySelector('#reset').click();
            const move = document.querySelector('#calc-move');
            move.value = '5';
            move.dispatchEvent(new Event('input', { bubbles: true }));
            return {
              searched,
              names,
              energy,
              sorted,
              points: document.querySelector('#calc-points').textContent,
              rows: document.querySelectorAll('#qqq-table tbody tr').length,
              wraps: document.querySelectorAll('#qqq-table td.cell-wrap').length,
              bad: document.querySelectorAll('#qqq-table .wrap').length,
            };
          })()`,
          returnByValue: true,
        })).result.value;
        assert.deepEqual(interact.searched, ['AAPL'], 'search filters the holding table');
        assert.match(interact.names[0], /蘋果/);
        assert.deepEqual(interact.energy, ['ARM', 'PDD']);
        assert.deepEqual(interact.sorted, ['ARM', 'PDD'], 'ticker sort reorders the filtered rows');
        assert.equal(interact.points, '+0.38%');
        assert.equal(interact.rows, 101, 'reset restores every holding');
        assert.equal(interact.wraps, 202);
        assert.equal(interact.bad, 0);
      }
      assert.ok(s.reviewOverflow <= 1, `${width} review table scrolls by ${s.reviewOverflow}`);
      assert.ok(s.longRight <= s.reviewRight + 1, `${width} long review cell escapes the table`);
    } else if (path.includes('/sp500-constituents')) {
      assert.equal(s.h1, '標普500指數（S&P 500／SPY／VOO）成分股與權重全覽：500間公司、503隻代號');
      assert.equal((await send('Runtime.evaluate', { expression: 'document.querySelectorAll("h1").length', returnByValue: true })).result.value, 1);
      const interact = (await send('Runtime.evaluate', {
        expression: `(() => {
          const tickers = () => [...document.querySelectorAll('#spx-tbody tr')].map((tr) => tr.children[1].textContent);
          const sectors = () => [...document.querySelectorAll('#spx-tbody .spill')].map((el) => el.textContent);
          const q = document.querySelector('#q');
          q.value = 'AAPL';
          q.dispatchEvent(new Event('input', { bubbles: true }));
          const searched = tickers();
          q.value = '';
          q.dispatchEvent(new Event('input', { bubbles: true }));
          const sec = document.querySelector('#sec');
          sec.value = '能源';
          sec.dispatchEvent(new Event('change', { bubbles: true }));
          const energy = tickers();
          const energySectors = sectors();
          document.querySelector('[data-sort="ticker"]').click();
          const sorted = tickers();
          const move = document.querySelector('#calc-move');
          move.value = '1';
          move.dispatchEvent(new Event('input', { bubbles: true }));
          const points = document.querySelector('#calc-points').textContent;
          document.querySelector('#reset').click();
          const resetRows = document.querySelectorAll('#spx-tbody tr').length;
          document.querySelector('#expand-all').click();
          return { searched, energy, energySectors, sorted, points, resetRows, expanded: document.querySelectorAll('#spx-tbody tr').length };
        })()`,
        returnByValue: true,
      })).result.value;
      assert.deepEqual(interact.searched, ['AAPL'], `${width} search`);
      assert.ok(interact.energy.includes('XOM'), `${width} energy filter`);
      assert.ok(interact.energySectors.every((name) => name === '能源'), `${width} energy rows`);
      assert.deepEqual(interact.sorted, [...interact.energy].sort((a, b) => a.localeCompare(b)), `${width} ticker sort`);
      assert.equal(interact.points, '6.0 點', `${width} calculator`);
      assert.equal(interact.resetRows, 50, `${width} reset`);
      assert.equal(interact.expanded, 503, `${width} expand`);
      assert.deepEqual(pageErrors, [], `${path} ${width} console ${JSON.stringify(pageErrors)}`);
    } else if (path.includes('/dow-jones-djia')) {
      assert.equal(s.h1, '道瓊斯指數（道指）30隻成分股與權重拆解：價格加權點樣左右升跌');
      assert.equal((await send('Runtime.evaluate', { expression: 'document.querySelectorAll("h1").length', returnByValue: true })).result.value, 1);
      const interact = (await send('Runtime.evaluate', {
        expression: `(() => {
          const tickers = () => [...document.querySelectorAll('#djia-table tbody tr')].map((tr) => tr.children[1].textContent);
          const initial = document.querySelector('#calc-points').textContent;
          const q = document.querySelector('#q');
          q.value = '高盛';
          q.dispatchEvent(new Event('input', { bubbles: true }));
          const searched = tickers();
          q.value = '';
          q.dispatchEvent(new Event('input', { bubbles: true }));
          const sec = document.querySelector('#sec');
          sec.value = '科技';
          sec.dispatchEvent(new Event('change', { bubbles: true }));
          const tech = tickers();
          document.querySelector('[data-sort="ticker"]').click();
          const sorted = tickers();
          const move = document.querySelector('#calc-move');
          move.value = '1';
          move.dispatchEvent(new Event('input', { bubbles: true }));
          const points = document.querySelector('#calc-points').textContent;
          document.querySelector('#reset').click();
          return { initial, searched, tech, sorted, points, resetRows: tickers().length, first: tickers()[0] };
        })()`,
        returnByValue: true,
      })).result.value;
      assert.equal(interact.initial, '+493.63 點', `${width} default divisor impact`);
      assert.deepEqual(interact.searched, ['GS'], `${width} search`);
      assert.ok(interact.tech.includes('NVDA') && interact.tech.includes('AAPL') && !interact.tech.includes('GS'), `${width} tech filter`);
      assert.deepEqual(interact.sorted, [...interact.tech].sort((a, b) => a.localeCompare(b)), `${width} ticker sort`);
      assert.equal(interact.points, '+49.36 點', `${width} calculator`);
      assert.equal(interact.resetRows, 30, `${width} reset`);
      assert.equal(interact.first, 'GS', `${width} weight order`);
      assert.deepEqual(pageErrors, [], `${path} ${width} console ${JSON.stringify(pageErrors)}`);
    } else if (path === '/blog/' || path.startsWith('/blog/?')) {
      assert.equal(s.h1, 'Blog');
      const filter = (await send('Runtime.evaluate', {
        expression: `(() => {
          const visible = () => [...document.querySelectorAll('.post-item')].filter((el) => !el.hidden).map((el) => el.querySelector('a').getAttribute('href'));
          const params = () => {
            const p = new URLSearchParams(location.search);
            return { topic: p.get('topic') || '', q: p.get('q') || '' };
          };
          const pressed = (topic) => document.querySelector('.topic-pill[data-topic="' + topic + '"]')?.getAttribute('aria-pressed');
          const count = () => document.querySelector('[data-result-n]').textContent;
          const emptyHidden = () => document.querySelector('[data-empty]').hidden;
          const box = () => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth });
          const ready = document.querySelector('[data-blog-index]')?.dataset.ready || '';
          const domCards = document.querySelectorAll('.post-item').length;
          if (location.search) {
            return {
              mode: 'url', ready, domCards, visible: visible(), count: count(), params: params(),
              pressed: pressed('指數拆解'), allPressed: pressed(''), input: document.querySelector('#blog-q').value,
              emptyHidden: emptyHidden(), box: box(),
            };
          }
          const q = document.querySelector('#blog-q');
          q.value = 'HSTECH';
          q.dispatchEvent(new Event('input', { bubbles: true }));
          const keyword = { visible: visible(), count: count(), params: params(), emptyHidden: emptyHidden() };
          document.querySelector('.topic-pill[data-topic="恒生指數"]').click();
          const stacked = { visible: visible(), count: count(), params: params(), emptyHidden: emptyHidden(), pressed: pressed('恒生指數') };
          const submit = new Event('submit', { bubbles: true, cancelable: true });
          document.querySelector('.blog-search').dispatchEvent(submit);
          document.querySelector('[data-reset]').click();
          const reset = { visible: visible(), count: count(), params: params(), q: q.value, allPressed: pressed(''), emptyHidden: emptyHidden(), path: location.pathname };
          document.querySelector('.topic-badge[data-topic="恒生科技指數"]').click();
          const badge = { visible: visible(), count: count(), params: params(), pressed: pressed('恒生科技指數'), path: location.pathname };
          return { mode: 'click', ready, domCards, keyword, stacked, submitPrevented: submit.defaultPrevented, reset, badge, box: box() };
        })()`,
        returnByValue: true,
      })).result.value;
      assert.equal(filter.ready, '1', `${path} ${width} index script`);
      assert.equal(filter.domCards, 36, `${path} ${width} static cards stay in the DOM`);
      assert.ok(filter.box.scroll <= filter.box.client + 1, `${path} ${width} overflow after filter ${filter.box.scroll} > ${filter.box.client}`);
      if (filter.mode === 'url') {
        assert.deepEqual(filter.visible, ['/blog/hstech-constituents-weights/'], `${width} url restore`);
        assert.equal(filter.count, '1');
        assert.equal(filter.params.topic, '指數拆解');
        assert.equal(filter.params.q, '擴容');
        assert.equal(filter.pressed, 'true');
        assert.equal(filter.allPressed, 'false');
        assert.equal(filter.input, '擴容');
        assert.equal(filter.emptyHidden, true);
      } else {
        assert.deepEqual(filter.keyword.visible, ['/blog/hstech-constituents-weights/'], `${width} keyword`);
        assert.equal(filter.keyword.count, '1');
        assert.equal(filter.keyword.params.q, 'HSTECH');
        assert.equal(filter.keyword.params.topic, '');
        assert.deepEqual(filter.stacked.visible, [], `${width} stacked empty`);
        assert.equal(filter.stacked.count, '0');
        assert.equal(filter.stacked.emptyHidden, false);
        assert.equal(filter.stacked.params.topic, '恒生指數');
        assert.equal(filter.stacked.params.q, 'HSTECH');
        assert.equal(filter.stacked.pressed, 'true');
        assert.equal(filter.submitPrevented, true);
        assert.equal(filter.reset.count, '36');
        assert.equal(filter.reset.q, '');
        assert.deepEqual(filter.reset.params, { topic: '', q: '' });
        assert.equal(filter.reset.allPressed, 'true');
        assert.equal(filter.reset.emptyHidden, true);
        assert.deepEqual(filter.reset.visible, ['/blog/dxy-us-dollar-index-guide/', '/blog/euro-stoxx-50-constituents-weights/', '/blog/ftse-100-constituents-weights/', '/blog/hsci-constituents-weights/', '/blog/msci-emerging-markets-constituents-weights/', '/blog/nasdaq-golden-dragon-china-constituents-weights/', '/blog/nifty-50-constituents-weights/', '/blog/sse-composite-index-guide/', '/blog/sti-straits-times-index-constituents-weights/', '/blog/us-10y-treasury-yield-guide/', '/blog/hstech-michael-burry-commentary/', '/blog/hk-auction-pos-cas-vcm-guide/', '/blog/hk-etf-high-dividend-guide/', '/blog/hk-ipo-grey-market-fini-guide/', '/blog/hk-short-selling-ratio-guide/', '/blog/hk-tick-size-odd-lots-rights-issue-guide/', '/blog/csi-300-constituents-weights/', '/blog/dow-jones-djia-constituents-weights/', '/blog/ftse-china-a50-constituents-weights/', '/blog/hk-adr-black-futures-guide/', '/blog/hk-stock-connect-southbound-guide/', '/blog/hk-stock-ex-dividend-tax-guide/', '/blog/hk-stock-trading-fees-guide/', '/blog/hk-warrants-cbbc-guide/', '/blog/hscei-constituents-weights/', '/blog/kospi-constituents-weights/', '/blog/msci-world-constituents-weights/', '/blog/nikkei-225-constituents-weights/', '/blog/russell-2000-iwm-constituents-weights/', '/blog/sox-semiconductor-constituents-weights/', '/blog/sp500-constituents-weights/', '/blog/taiex-constituents-weights/', '/blog/vix-volatility-index-guide/', '/blog/hsi-constituents-weights/', '/blog/hstech-constituents-weights/', '/blog/qqq-nasdaq-100-constituents-weights/']);
        assert.equal(filter.reset.path, '/blog/');
        assert.deepEqual(filter.badge.visible, ['/blog/hstech-michael-burry-commentary/', '/blog/hstech-constituents-weights/']);
        assert.equal(filter.badge.pressed, 'true');
        assert.equal(filter.badge.params.topic, '恒生科技指數');
        assert.equal(filter.badge.params.q, '');
        assert.equal(filter.badge.path, '/blog/');
      }
    }
    ws.close();
    await fetch(`http://127.0.0.1:${debugPort}/json/close/${target.id}`);
  }
});
