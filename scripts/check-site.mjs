// node scripts/check-site.mjs
// Structural checks for the static site: tool registry, page wiring, local links and imports,
// reserved paths owned by other publishers, the backtest price manifest, and blog preflight.
// Exit 1 on errors.

import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bootStampError } from './home-assets.mjs';
import { staticChromeError } from './static-chrome.mjs';
import { indexingHeaderErrors } from './headers.mjs';
import { findIndexNowKey } from './indexnow.mjs';
import { SAME_AS, SITE_ORIGIN } from './seo-meta.mjs';
import { blogDrift } from './blog.mjs';
import { blogPreflight } from './blog-preflight.mjs';
import { sitemapDrift } from './sitemap.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SKIP_DIRS = new Set(['.git', 'node_modules', '.github', 'scripts']);
const STATUSES = new Set(['live', 'new', 'beta', 'soon']);
const OWNERS = new Set(['repo', 'news-analyst']);
const errors = [];
const notes = [];
const err = (m) => errors.push(m);

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}
const rel = (p) => relative(ROOT, p);
const files = walk(ROOT);

// ---- registry
const reg = JSON.parse(readFileSync(join(ROOT, 'assets/tools.json'), 'utf8'));
const ids = new Set();
const reserved = [];
for (const t of reg.tools) {
  const where = `tools.json "${t.id}"`;
  if (!/^[a-z0-9-]+$/.test(t.id || '')) err(`${where}: id must be kebab-case`);
  if (ids.has(t.id)) err(`${where}: duplicate id`);
  ids.add(t.id);
  for (const k of ['title', 'summary', 'status', 'owner', 'chrome']) if (!t[k]) err(`${where}: missing "${k}"`);
  if (!STATUSES.has(t.status)) err(`${where}: status must be one of ${[...STATUSES]}`);
  if (!OWNERS.has(t.owner)) err(`${where}: owner must be one of ${[...OWNERS]}`);
  if (t.href === null || t.href === undefined) {
    if (t.status !== 'soon') err(`${where}: only "soon" tools may have no href`);
    continue;
  }
  if (!/^\/[a-z0-9-]+\/$/.test(t.href)) err(`${where}: href must look like "/slug/"`);
  const dir = t.href.slice(1, -1);
  if (t.owner === 'news-analyst') {
    reserved.push(dir + '/');
    continue;
  }
  const page = join(ROOT, dir, 'index.html');
  if (!existsSync(page)) {
    err(`${where}: ${dir}/index.html does not exist`);
    continue;
  }
  if (t.chrome === 'shared') {
    const html = readFileSync(page, 'utf8');
    for (const needle of ['/assets/css/theme.css', '/assets/js/site.js', 'data-site-header', 'data-site-footer']) {
      if (!html.includes(needle)) err(`${dir}/index.html: shared-chrome tool must include ${needle}`);
    }
  }
}
notes.push(`${reg.tools.length} tools registered (${reg.tools.filter((t) => t.href).length} with pages)`);
if (reg.site?.url !== SITE_ORIGIN) err(`tools.json site.url must be ${SITE_ORIGIN}`);
if (reg.site?.name !== 'News Chart' || reg.site?.owner !== 'ADRRR') err('tools.json name must be News Chart and owner ADRRR');
if (reg.site?.tagline !== 'Systematic markets research from Hong Kong') err('tools.json tagline is owned by the brand preview and must stay unchanged');

// A root 404.html is what stops Cloudflare Pages from serving index.html with 200 for unknown paths.
const notFound = join(ROOT, '404.html');
if (!existsSync(notFound)) err('404.html missing at the site root; Pages would serve index.html with status 200');
else {
  const html = readFileSync(notFound, 'utf8');
  for (const needle of ['/assets/css/theme.css', '/assets/js/site.js', 'data-site-header', 'data-site-footer']) {
    if (!html.includes(needle)) err(`404.html must include ${needle}`);
  }
  for (const href of ['href="/"', 'href="/backtest/"', 'href="/politician-tracker/"', 'href="/news/"']) {
    if (!html.includes(href)) err(`404.html must link ${href}`);
  }
}

// ---- reserved paths: published by someone else, must not exist in the repo
for (const r of reserved) {
  const clash = files.filter((f) => rel(f).startsWith(r));
  if (clash.length) err(`${r} is published by the News Analyst; remove from repo: ${clash.slice(0, 3).map(rel).join(', ')}`);
}
notes.push(`reserved for external publishers: ${reserved.join(', ') || 'none'}`);

// ---- local links in HTML and imports in JS
const isReserved = (p) => reserved.some((r) => p.replace(/^\//, '').startsWith(r) || p === '/' + r.slice(0, -1));
// /latest is a 302 to today's /news/YYYYMMDD/, merged into _redirects by the News Analyst at upload.
const PUBLISHED_ELSEWHERE = new Set(['/latest', '/latest/']);
function resolvesLocal(urlPath, fromFile) {
  const clean = urlPath.split('#')[0].split('?')[0];
  if (!clean) return true;
  const abs = clean.startsWith('/') ? join(ROOT, clean) : join(dirname(fromFile), clean);
  if (clean.startsWith('/') && isReserved(clean)) return true;
  if (PUBLISHED_ELSEWHERE.has(clean)) return true;
  if (existsSync(abs) && statSync(abs).isFile()) return true;
  if (existsSync(join(abs, 'index.html'))) return true;
  return false;
}
let linkCount = 0;
for (const f of files.filter((p) => p.endsWith('.html'))) {
  const html = readFileSync(f, 'utf8');
  for (const m of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const u = m[1];
    if (/^(https?:|mailto:|data:|#|javascript:|\{)/.test(u) || u.includes('${')) continue;
    linkCount++;
    if (!resolvesLocal(u, f)) err(`${rel(f)}: broken link ${u}`);
  }
}
let importCount = 0;
for (const f of files.filter((p) => /\.m?js$/.test(p) && !p.includes('/vendor/'))) {
  const src = readFileSync(f, 'utf8');
  for (const m of src.matchAll(/(?:^|\n)\s*(?:import|export)\s[^'"]*?from\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g)) {
    const spec = m[1] || m[2];
    if (spec.startsWith('node:') || !/^[./]/.test(spec)) continue;
    importCount++;
    if (!resolvesLocal(spec, f)) err(`${rel(f)}: unresolved import ${spec}`);
  }
}
notes.push(`${linkCount} local links and ${importCount} module imports resolve`);

// ---- backtest price manifest
const mPath = join(ROOT, 'backtest/data/prices/manifest.json');
if (existsSync(mPath)) {
  const m = JSON.parse(readFileSync(mPath, 'utf8'));
  for (const s of m.symbols) {
    const csv = join(ROOT, 'backtest/data/prices', s.file);
    if (!existsSync(csv)) err(`manifest: ${s.symbol} → missing ${s.file}`);
  }
  const stale = m.symbols.filter((s) => s.stale).map((s) => s.symbol);
  notes.push(`price manifest: ${m.symbols.length} symbols, generated ${m.generated_at}${stale.length ? `, stale: ${stale.join(' ')}` : ''}`);
} else err('backtest/data/prices/manifest.json missing');

// ---- search indexing (robots, headers, sitemap, social tags)
const robotsPath = join(ROOT, 'robots.txt');
const robots = existsSync(robotsPath) ? readFileSync(robotsPath, 'utf8') : '';
if (!robots) err('robots.txt missing');
else {
  if (!robots.includes(`Sitemap: ${SITE_ORIGIN}/sitemap.xml`)) err(`robots.txt must point at ${SITE_ORIGIN}/sitemap.xml`);
  if (/^disallow:\s*\/\s*$/im.test(robots)) err('robots.txt must not Disallow: /');
  if (!robots.includes('Disallow: /api/')) err('robots.txt must disallow /api/');
  for (const agent of ['*', 'Googlebot', 'Bingbot', 'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'PerplexityBot', 'ClaudeBot']) {
    const escaped = agent.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (!new RegExp(`^user-agent:\\s*${escaped}\\s*$`, 'im').test(robots)) err(`robots.txt must name ${agent}`);
  }
}
const key = findIndexNowKey(ROOT);
if (!key) err('IndexNow key file missing at the site root (<hex>.txt whose contents are the key)');
const headerText = existsSync(join(ROOT, '_headers')) ? readFileSync(join(ROOT, '_headers'), 'utf8') : '';
for (const problem of indexingHeaderErrors(headerText, { keyFile: key?.file })) err(problem);
{
  const problem = bootStampError(ROOT);
  if (problem) err(problem);
}
{
  const problem = staticChromeError(ROOT);
  if (problem) err(problem);
}
const llmsPath = join(ROOT, 'llms.txt');
if (!existsSync(llmsPath)) err('llms.txt missing');
else {
  const llms = readFileSync(llmsPath, 'utf8');
  for (const needle of ['Backtest', 'Politician Tracker', 'Morning Report', '/hsi-lab/', '/news/feed.xml', 'no site search', 'News Chart', '港股美股早報，每朝 9 點前', 'https://news-chart.com/contact/', 'info@news-chart.com']) {
    if (!llms.includes(needle)) err(`llms.txt must mention ${needle}`);
  }
  for (const banned of ['ADRRR', 'News Lab', 'V14 Capital']) {
    if (llms.toLowerCase().includes(banned.toLowerCase())) err(`llms.txt must not mention ${banned}`);
  }
  const publishedBlog = readdirSync(join(ROOT, 'blog'))
    .filter((name) => existsSync(join(ROOT, 'blog', name, 'index.html')))
    .sort();
  const llmsBlog = [...llms.matchAll(/https:\/\/news-chart\.com\/blog\/([a-z0-9-]+)\//g)].map((m) => m[1]);
  const llmsBlogSet = new Set(llmsBlog);
  if (llmsBlog.length !== llmsBlogSet.size) err('llms.txt has duplicate /blog/<slug>/ URLs');
  const missing = publishedBlog.filter((slug) => !llmsBlogSet.has(slug));
  const extra = [...llmsBlogSet].filter((slug) => !publishedBlog.includes(slug)).sort();
  if (missing.length) err(`llms.txt missing published blog guides: ${missing.join(', ')}`);
  if (extra.length) err(`llms.txt lists unpublished blog guides: ${extra.join(', ')}`);
  if (!missing.length && !extra.length) notes.push(`llms.txt lists ${publishedBlog.length} blog guides matching blog/<slug>/index.html`);
}
const brandIcon = join(ROOT, 'assets/brand/favicon.ico');
const rootIcon = join(ROOT, 'favicon.ico');
if (!existsSync(rootIcon) || !existsSync(brandIcon)) err('favicon.ico missing at / or /assets/brand/favicon.ico');
else if (!readFileSync(rootIcon).equals(readFileSync(brandIcon))) err('favicon.ico must match assets/brand/favicon.ico');
if (SITE_ORIGIN !== 'https://news-chart.com') err(`SITE_ORIGIN must stay https://news-chart.com (got ${SITE_ORIGIN})`);
const indexable = [
  ['index.html', `${SITE_ORIGIN}/`],
  ['backtest/index.html', `${SITE_ORIGIN}/backtest/`],
  ['politician-tracker/index.html', `${SITE_ORIGIN}/politician-tracker/`],
  ['movers/index.html', `${SITE_ORIGIN}/movers/`],
  ['about/index.html', `${SITE_ORIGIN}/about/`],
  ['contact/index.html', `${SITE_ORIGIN}/contact/`],
];
const titles = [];
for (const [file, canonical] of indexable) {
  const html = readFileSync(join(ROOT, file), 'utf8');
  const title = (html.match(/<title>([^<]*)<\/title>/i) || [])[1] || '';
  titles.push(title);
  if (!title) err(`${file}: missing <title>`);
  if (!/name="description" content="[^"]+"/.test(html)) err(`${file}: missing meta description`);
  if (!html.includes(`rel="canonical" href="${canonical}"`)) err(`${file}: missing canonical ${canonical}`);
  if (!html.includes(`property="og:url" content="${canonical}"`)) err(`${file}: og:url must match canonical ${canonical}`);
  if (!html.includes(`property="og:image" content="${SITE_ORIGIN}/assets/brand/og-image.png"`)) err(`${file}: og:image must use ${SITE_ORIGIN}`);
  if (!html.includes(`"@id":"${SITE_ORIGIN}/#organization"`)) err(`${file}: Organization @id must use ${SITE_ORIGIN}`);
  if (html.includes('https://adrnnng.com')) err(`${file}: absolute public URL still uses https://adrnnng.com`);
  if (file === 'index.html') {
    if (!html.includes('https://buttondown.com/api/emails/embed-subscribe/news-chart')) err('index.html must keep the Buttondown /news-chart sender');
    if (!html.includes('https://buttondown.com/news-chart')) err('index.html must keep the Buttondown /news-chart subscribe link');
  }
  for (const prop of ['og:title', 'og:description', 'og:url', 'og:image']) {
    if (!html.includes(`property="${prop}"`)) err(`${file}: missing ${prop}`);
  }
  for (const name of ['twitter:card', 'twitter:title', 'twitter:description', 'twitter:image']) {
    if (!html.includes(`name="${name}"`)) err(`${file}: missing ${name}`);
  }
  if (!html.includes('property="og:locale" content="zh_HK"')) err(`${file}: missing og:locale zh_HK`);
  // /, /backtest/, /movers/, and /contact/ omit twitter:site. Every other indexable page still names @adrnnng.
  if (file === 'index.html' || file === 'backtest/index.html' || file === 'movers/index.html' || file === 'contact/index.html') {
    if (/name="twitter:site"/i.test(html)) err(`${file}: must not set twitter:site`);
  } else if (!html.includes('name="twitter:site" content="@adrnnng"')) {
    err(`${file}: missing twitter:site @adrnnng`);
  }
  if (!html.includes('id="adrnnng-site"') || !html.includes('"@type":"Organization"') || !html.includes('"@type":"WebSite"')) {
    err(`${file}: missing Organization and WebSite JSON-LD`);
  }
  const siteLd = /<script type="application\/ld\+json" id="adrnnng-site">([\s\S]*?)<\/script>/.exec(html);
  try {
    const org = JSON.parse(siteLd?.[1] || '{}')['@graph']?.find((node) => node['@type'] === 'Organization');
    if (JSON.stringify(org?.sameAs) !== JSON.stringify(SAME_AS)) err(`${file}: Organization sameAs must list the official News Chart profiles`);
  } catch {
    err(`${file}: Organization JSON-LD is not valid JSON`);
  }
  if (/SearchAction/.test(html)) err(`${file}: must not add SearchAction`);
  if (file !== 'movers/index.html' && /FAQPage/.test(html)) err(`${file}: must not add SearchAction or FAQPage`);
  if (file === 'movers/index.html' && !/"@type":"FAQPage"/.test(html)) err(`${file}: must include FAQPage JSON-LD`);
  if (/\bnoindex\b/i.test(html)) err(`${file}: must not set noindex`);
}
{
  const contact = existsSync(join(ROOT, 'contact/index.html')) ? readFileSync(join(ROOT, 'contact/index.html'), 'utf8') : '';
  if (!contact) err('contact/index.html missing');
  else {
    for (const needle of [
      'mailto:info@news-chart.com',
      '複製電郵',
      '讀者報錯與功能建議',
      '商業合作與贊助查詢',
      '媒體與其他查詢',
      '一般於 2–3 個工作天內回覆',
      'News Chart 僅提供公開市場資訊與研究工具，不提供個人投資意見、買賣建議或個別持倉諮詢。',
      'https://www.instagram.com/news_chart/',
      'https://www.threads.com/@news_chart',
      'https://www.facebook.com/profile.php?id=61598150613108',
      'https://www.youtube.com/@news-chart',
      'https://newschart.substack.com/',
      '/assets/js/site.js',
      'data-site-footer',
    ]) {
      if (!contact.includes(needle)) err(`contact/index.html must include ${needle}`);
    }
    if (/\bADRRR\b/.test(contact)) err('contact/index.html must not use ADRRR branding');
    if (/\bfutu\b|富途|\byahoo\b|雅虎/i.test(contact)) err('contact/index.html must not name a quote vendor');
    const simplified = contact.match(/[价涨额汇资业医药网专这们两东车银证债险类盘场营续]/);
    if (simplified) err(`contact/index.html has simplified character ${simplified[0]}`);
  }
  const movers = readFileSync(join(ROOT, 'movers/index.html'), 'utf8');
  if (!movers.includes('/assets/js/site.js') || !movers.includes('data-site-footer')) err('movers/index.html must load the shared site footer');
  if (!movers.includes('href="/contact/"')) err('movers/index.html footer must link /contact/');
  const footerChrome = readFileSync(join(ROOT, 'assets/js/chrome-html.js'), 'utf8');
  if (!footerChrome.includes('href="/contact/"') || !footerChrome.includes('聯絡我們')) err('shared footer must include 聯絡我們 -> /contact/');
  if (/instagram\.com|threads\.com|facebook\.com|(?:^|[^a-z])x\.com|twitter\.com/i.test(footerChrome)) {
    err('shared footer must not add Instagram, Threads, Facebook, or X links');
  }
}
if (new Set(titles.filter(Boolean)).size !== titles.filter(Boolean).length) err(`page titles must be unique: ${titles.join(' | ')}`);
if (existsSync(notFound) && !/\bnoindex\b/i.test(readFileSync(notFound, 'utf8'))) err('404.html should stay noindex');
const thanksPage = join(ROOT, 'thanks/index.html');
if (!existsSync(thanksPage)) err('thanks/index.html missing');
else if (!/\bnoindex\b/i.test(readFileSync(thanksPage, 'utf8'))) err('thanks/index.html must stay noindex');
const redirectPath = join(ROOT, '_redirects');
const redirectText = existsSync(redirectPath) ? readFileSync(redirectPath, 'utf8') : '';
const redirectRules = redirectText.split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('#'));
if (!redirectText) err('_redirects missing');
else {
  // Pages applies _redirects on every attached hostname. A /* rule to the new
  // origin loops once news-chart.com is on this project. Host-specific rules
  // for adrnnng.com / newsandchart.com would fire on the next upload, before
  // that hostname is known to serve HTTPS, so they stay out of this file.
  if (redirectRules.some((line) => line.includes('news-chart.com'))) err('_redirects rules must not mention news-chart.com');
  if (redirectRules.some((line) => /^\/\*/.test(line))) err('_redirects must not use an unconditional /* rule');
  for (const rule of [
    'https://www.adrnnng.com/* https://adrnnng.com/:splat 301',
    'http://www.adrnnng.com/* https://adrnnng.com/:splat 301',
    '/backtesting/* /backtest/:splat 301',
    '/backtesting /backtest/ 301',
  ]) {
    if (!redirectRules.includes(rule)) err(`_redirects missing ${rule}`);
  }
  if (!redirectRules.some((line) => line.startsWith('/hsi-lab /backtest/?strategy='))) err('_redirects must keep the /hsi-lab alias');
  if (!redirectRules.some((line) => line.startsWith('/hsi-lab/ /backtest/?strategy='))) err('_redirects must keep the /hsi-lab/ alias');
}
for (const problem of blogDrift(ROOT)) err(problem);
{
  const preflight = blogPreflight(ROOT);
  for (const problem of preflight) err(problem);
  if (!preflight.length) notes.push('blog preflight: descriptions, draft wording, and internal links');
}
for (const problem of sitemapDrift(ROOT)) err(problem);

for (const n of notes) console.log(`  · ${n}`);
if (errors.length) {
  console.error(`\n${errors.length} problem(s):`);
  for (const e of errors) console.error(`  ✗ ${e}`);
  process.exit(1);
}
console.log('\nsite check passed');
