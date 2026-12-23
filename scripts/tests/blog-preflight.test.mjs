import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadPosts } from '../blog.mjs';
import { blogPreflight } from '../blog-preflight.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

const PUBLISHED = [
  'hsi-constituents-weights',
  'hstech-constituents-weights',
  'qqq-nasdaq-100-constituents-weights',
  'sp500-constituents-weights',
  'dow-jones-djia-constituents-weights',
  'hscei-constituents-weights',
  'sox-semiconductor-constituents-weights',
  'russell-2000-iwm-constituents-weights',
  'nikkei-225-constituents-weights',
  'csi-300-constituents-weights',
  'ftse-china-a50-constituents-weights',
  'vix-volatility-index-guide',
  'taiex-constituents-weights',
  'kospi-constituents-weights',
  'msci-world-constituents-weights',
  'hk-stock-connect-southbound-guide',
  'hk-adr-black-futures-guide',
  'hk-stock-ex-dividend-tax-guide',
  'hk-stock-trading-fees-guide',
  'hk-warrants-cbbc-guide',
  'hk-auction-pos-cas-vcm-guide',
  'hk-ipo-grey-market-fini-guide',
  'hk-short-selling-ratio-guide',
  'hk-tick-size-odd-lots-rights-issue-guide',
  'hk-etf-high-dividend-guide',
  'hstech-michael-burry-commentary',
  'nasdaq-golden-dragon-china-constituents-weights',
  'hsci-constituents-weights',
  'sse-composite-index-guide',
  'msci-emerging-markets-constituents-weights',
  'nifty-50-constituents-weights',
  'euro-stoxx-50-constituents-weights',
  'ftse-100-constituents-weights',
  'sti-straits-times-index-constituents-weights',
  'dxy-us-dollar-index-guide',
  'us-10y-treasury-yield-guide',
];

test('all 36 published articles pass description, draft-word, and link preflight', () => {
  const posts = loadPosts(join(root, 'blog/posts'));
  assert.equal(posts.length, 36);
  assert.deepEqual(posts.map((post) => post.slug).sort(), [...PUBLISHED].sort());
  assert.deepEqual(blogPreflight(root), []);
  assert.doesNotMatch(read('blog/nikkei-225-constituents-weights/index.html'), /State Street|道瓊斯|DJIA|Dow Jones/);
});

test('site check runs blog preflight', () => {
  assert.match(read('scripts/check-site.mjs'), /blogPreflight\(ROOT\)/);
  assert.match(read('.github/workflows/site-check.yml'), /blog preflight/i);
  assert.match(read('.github/workflows/site-check.yml'), /npm run check/);
});

function articleHtml({
  slug, title, headline, description, canonical, body = '<p>正文</p>', h1, og, twitter, ld, extraHead = '', className = '',
}) {
  const canon = canonical ?? `https://news-chart.com/blog/${slug}/`;
  return `<!doctype html>
<html lang="zh-Hant-HK">
<head>
  <title>${title}</title>
  <meta name="description" content="${description}">
  <meta property="og:description" content="${og ?? description}">
  <meta name="twitter:description" content="${twitter ?? description}">
  <link rel="canonical" href="${canon}">
  ${extraHead}
  <script type="application/ld+json">
  {"@graph":[{"@type":"Article","description":${JSON.stringify(ld ?? description)}}]}
  </script>
</head>
<body>
  <h1>${h1 ?? headline}</h1>
  <div class="${className}">${body}</div>
</body>
</html>`;
}

async function withSite(run) {
  const dir = await mkdtemp(join(tmpdir(), 'blog-preflight-'));
  await mkdir(join(dir, 'blog'), { recursive: true });
  await mkdir(join(dir, 'assets'), { recursive: true });
  await writeFile(join(dir, 'assets/tools.json'), JSON.stringify({
    tools: [{ id: 'news', href: '/news/', owner: 'news-analyst' }],
  }));
  const api = {
    async index(body = '<p>Blog</p>') {
      await writeFile(join(dir, 'blog/index.html'), `<!doctype html><html><head><title>Blog</title><meta name="description" content="筆記"><link rel="canonical" href="https://news-chart.com/blog/"></head><body><h1>Blog</h1>${body}</body></html>`);
    },
    async post(spec) {
      const folder = join(dir, 'blog/posts', spec.slug);
      await mkdir(folder, { recursive: true });
      await writeFile(join(folder, 'body.html'), '<p>x</p>');
      await writeFile(join(folder, 'post.json'), JSON.stringify({
        slug: spec.slug,
        title: spec.title,
        headline: spec.headline,
        description: spec.description,
        summary: spec.description,
        publishedAt: '2026-12-01',
        updatedAt: '2026-12-01',
        category: '指數',
        tags: spec.tags || [],
        topics: spec.topics || [],
        readingMinutes: 3,
        breadcrumb: spec.headline,
        faq: [],
        scripts: [],
        draft: spec.draft || undefined,
      }));
      if (spec.html === false) return;
      await mkdir(join(dir, 'blog', spec.slug), { recursive: true });
      await writeFile(join(dir, 'blog', spec.slug, 'index.html'), spec.html || articleHtml(spec));
    },
    async file(rel, text = 'ok') {
      const abs = join(dir, rel);
      await mkdir(dirname(abs), { recursive: true });
      await writeFile(abs, text);
    },
  };
  try {
    await api.index();
    return await run(dir, api);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

const DOW = {
  slug: 'dow-jones-djia-constituents-weights',
  title: '道瓊斯指數（DJIA）',
  headline: '道瓊斯指數拆解',
  description: '拆解道瓊斯工業平均指數（道指／DJIA）並對比標普500。資料來自 State Street 官方持倉及 S&P Dow Jones Indices。',
  topics: ['道瓊斯指數'],
  tags: ['DJIA'],
};
const SP = {
  slug: 'sp500-constituents-weights',
  title: '標普500指數（S&P 500）',
  headline: '標普500指數拆解',
  description: '拆解標普500指數（S&P 500／SPX）並對比 SPY。資料來自 State Street、Vanguard、iShares 及 S&P Dow Jones Indices 官方來源。',
  topics: ['標普500'],
  tags: ['SPY'],
};
const NIKKEI = {
  slug: 'nikkei-225-constituents-weights',
  title: '日經225（Nikkei 225）',
  headline: '日經225拆解',
  description: '拆解日經225點樣用價格加權。資料來自日本經濟新聞社官方權重。',
  topics: ['日經225'],
  tags: ['Nikkei'],
};
const HSI = {
  slug: 'hsi-constituents-weights',
  title: '恒生指數',
  headline: '恒生指數拆解',
  description: '拆解恒生指數點樣計。資料來自恒生指數公司 2026 年 11 月 20 日季度檢討公告。',
  topics: ['恒生指數'],
  tags: ['恒生指數'],
};
const HSCEI = {
  slug: 'hscei-constituents-weights',
  title: '恒生國企指數（HSCEI）',
  headline: '恒生國企指數拆解',
  description: '拆解恒生國企指數（HSCEI）點樣計。資料來自恒生指數公司 2026 年 11 月 20 日季度檢討公告。',
  topics: ['恒生國企指數'],
  tags: ['HSCEI'],
};

test('comparisons, shared Hang Seng credit, classes, and dynamic routes are not false positives', async () => {
  const problems = await withSite(async (dir, api) => {
    await api.file('assets/brand/mark.svg', '<svg></svg>');
    await api.file('blog/sp500-constituents-weights/sheet.css', 'x');
    await api.index(`
      <a class="draft preview" href="/news/">晨報</a>
      <a href="https://news-chart.com/news/20260101/">day</a>
      <a href="https://www.news-chart.com/latest/feed">latest</a>
      <a href="https://example.com/preview/draft">外部</a>
      <a href="/assets/brand/mark.svg?v=1">mark</a>
      <p>redrafting the methodology，指數期貨與除數</p>
    `);
    await api.post({
      ...DOW,
      body: '<a href="#part">段</a><h2 id="part">段</h2><a class="draft" href="/blog/sp500-constituents-weights/">標普</a>',
    });
    await api.post({
      ...SP,
      body: '<a href="/blog/dow-jones-djia-constituents-weights/#part">道指</a><a href="sheet.css">css</a>',
    });
    await api.post(NIKKEI);
    await api.post(HSI);
    await api.post({
      ...HSCEI,
      extraHead: '<link rel="prev" href="https://news-chart.com/blog/hsi-constituents-weights/">',
      body: '<a href="../hsi-constituents-weights/">恒指</a>',
    });
    return blogPreflight(dir);
  });
  assert.deepEqual(problems, []);
});

test('a Nikkei description that pastes the Dow Jones source line fails', async () => {
  const pasted = `${NIKKEI.description}資料來自 State Street 官方持倉及 S&P Dow Jones Indices。`;
  const problems = await withSite(async (dir, api) => {
    await api.post(DOW);
    await api.post({ ...NIKKEI, description: pasted });
    return blogPreflight(dir);
  });
  const nikkei = problems.filter((problem) => problem.includes('nikkei-225'));
  assert.ok(nikkei.some((problem) => /State Street/.test(problem) && /S&P Dow Jones Indices/.test(problem) && /dow-jones-djia/.test(problem)), nikkei.join('\n'));
  assert.ok(nikkei.some((problem) => /copies dow-jones-djia-constituents-weights's source line/.test(problem)), nikkei.join('\n'));
  assert.equal(problems.some((problem) => problem.includes('sp500') || problem.startsWith('blog/dow-jones')), false);
});

test('copying another published description fails even when the four slots agree', async () => {
  const shared = '拆解日經225的價格加權規則，並列出全部成分股與權重。';
  const problems = await withSite(async (dir, api) => {
    await api.post({ ...NIKKEI, description: shared });
    await api.post({ ...SP, description: shared });
    return blogPreflight(dir);
  });
  assert.ok(problems.some((problem) => problem.includes('nikkei-225') && /copied from sp500-constituents-weights/.test(problem)), problems.join('\n'));
  assert.ok(problems.some((problem) => problem.includes('sp500') && /copied from nikkei-225/.test(problem)), problems.join('\n'));
  assert.ok(problems.some((problem) => problem.includes('sp500') && /does not name this article/.test(problem)), problems.join('\n'));
});

test('title and H1 fail when they name another index, even if they also name this one', async () => {
  const problems = await withSite(async (dir, api) => {
    await api.post(DOW);
    await api.post({
      ...NIKKEI,
      title: '日經225兼道瓊斯指數（DJIA）',
      headline: '日經225與 Dow Jones',
    });
    return blogPreflight(dir);
  });
  const nikkei = problems.filter((problem) => problem.includes('nikkei-225'));
  assert.ok(nikkei.some((problem) => /title mentions/.test(problem) && /道瓊斯指數/.test(problem) && /DJIA/.test(problem)), nikkei.join('\n'));
  assert.ok(nikkei.some((problem) => /H1 mentions/.test(problem) && /Dow Jones/.test(problem)), nikkei.join('\n'));
});

test('canonical that points at another article fails', async () => {
  const problems = await withSite(async (dir, api) => {
    await api.post(DOW);
    await api.post({
      ...NIKKEI,
      canonical: 'https://news-chart.com/blog/dow-jones-djia-constituents-weights/',
    });
    return blogPreflight(dir);
  });
  assert.ok(problems.some((problem) => /nikkei-225/.test(problem) && /canonical points at dow-jones-djia-constituents-weights instead of nikkei-225/.test(problem)), problems.join('\n'));
});

test('meta, Open Graph, Twitter, and JSON-LD descriptions must match post.json', async () => {
  const problems = await withSite(async (dir, api) => {
    await api.post({ ...NIKKEI, og: '拆解日經225，但 Open Graph 寫了另一句。' });
    await api.post({
      ...HSCEI,
      twitter: '拆解恒生國企指數，但 Twitter 寫了另一句。',
      ld: '拆解恒生國企指數，但 JSON-LD 寫了另一句。',
    });
    return blogPreflight(dir);
  });
  assert.ok(problems.some((problem) => /nikkei-225/.test(problem) && /og:description must match post.json description/.test(problem)), problems.join('\n'));
  assert.ok(problems.some((problem) => /hscei/.test(problem) && /twitter:description, Article JSON-LD description must match post.json description/.test(problem)), problems.join('\n'));
});

test('draft, preview, and review residue fails in meta, JSON-LD, comments, and visible text', async () => {
  const problems = await withSite(async (dir, api) => {
    await api.index('<p>這頁仍是草稿，待上線。</p><!-- 草案 -->');
    await api.post({
      ...NIKKEI,
      extraHead: '<meta name="review" content="internal draft">',
      html: articleHtml({
        ...NIKKEI,
        extraHead: '<meta name="review" content="internal draft">',
        body: '<p>尚未上線 preview</p><p>爭取 Not published</p><p>這段有 預覽 兩個字</p>',
      }).replace(
        '"@type":"Article"',
        '"@type":"WebPage","name":"預覽"},{"@type":"Article"',
      ),
    });
    return blogPreflight(dir);
  });
  const joined = problems.join('\n');
  assert.match(joined, /blog\/index\.html: body, comment contains "草稿"|blog\/index\.html: body contains "草稿"/);
  assert.match(joined, /blog\/index\.html: .*contains "待上線"/);
  assert.match(joined, /blog\/index\.html: .*contains "草案"/);
  assert.match(joined, /nikkei-225.*meta contains "draft"/);
  assert.match(joined, /nikkei-225.*JSON-LD, body contains "預覽"/);
  assert.match(joined, /nikkei-225.*body contains "尚未上線"/);
  assert.match(joined, /nikkei-225.*body contains "preview"/);
  assert.match(joined, /nikkei-225.*body contains "爭取"/);
  assert.match(joined, /nikkei-225.*body contains "not published"/);
  assert.doesNotMatch(joined, /must match post.json description/);
});

test('broken root-relative, absolute, prev, and anchor links fail', async () => {
  const problems = await withSite(async (dir, api) => {
    await api.index('<a href="/no-such-page/">x</a><a href="https://news-chart.com/also-missing/">y</a><a href="#gone">z</a>');
    await api.post({
      ...NIKKEI,
      extraHead: '<link rel="prev" href="https://news-chart.com/blog/missing-post/">',
      body: '<a href="missing.css">css</a><a href="/blog/dow-jones-djia-constituents-weights/#absent">x</a>',
    });
    await api.post({ ...DOW, body: '<h2 id="part">段</h2>' });
    return blogPreflight(dir);
  });
  const joined = problems.join('\n');
  assert.match(joined, /blog\/index\.html: broken internal link \/no-such-page\//);
  assert.match(joined, /blog\/index\.html: broken internal link https:\/\/news-chart\.com\/also-missing\//);
  assert.match(joined, /blog\/index\.html: broken anchor #gone/);
  assert.match(joined, /nikkei-225.*broken internal link https:\/\/news-chart\.com\/blog\/missing-post\//);
  assert.match(joined, /nikkei-225.*broken internal link missing\.css/);
  assert.match(joined, /nikkei-225.*broken anchor #absent/);
});

test('a compiled page for a draft, or a published post with no page, fails', async () => {
  const problems = await withSite(async (dir, api) => {
    await api.post({ ...NIKKEI, html: false });
    await api.post({ ...DOW, draft: true });
    return blogPreflight(dir);
  });
  assert.ok(problems.includes('blog/nikkei-225-constituents-weights/index.html is missing'), problems.join('\n'));
  assert.ok(problems.includes('blog/dow-jones-djia-constituents-weights/index.html has no published post'), problems.join('\n'));
});
