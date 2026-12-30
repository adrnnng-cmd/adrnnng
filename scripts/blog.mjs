// Content-driven static blog. One post is a folder under blog/posts/<slug>/:
//   post.json   metadata (title, description, dates, category, tags, topics, faq, scripts)
//   body.html   the article <main> contents (copy, charts, table, FAQ markup)
// An empty faq array is published as-is: no FAQ block and no FAQPage JSON-LD.
//   *.js        post-only data and behaviour listed in post.scripts
// blog/blog.json is the collection page. `node scripts/build-blog.mjs` writes
// blog/index.html and blog/<slug>/index.html from that source. A second post
// is a new folder; the shared template, CSS, and JSON-LD shape stay here.
// postsPerPage pages the index when the list outgrows one page (page 1 is
// /blog/, later pages are /blog/page/N/). Drafts (post.draft) are not published.

import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { headerInner } from '../assets/js/chrome-html.js';
import { SITE_ORIGIN, organizationNode } from './seo-meta.mjs';
import { footerBlock } from './static-chrome.mjs';

export const POSTS_PER_PAGE_DEFAULT = 24;
const REQUIRED = ['slug', 'title', 'headline', 'description', 'summary', 'publishedAt', 'updatedAt', 'category', 'tags', 'readingMinutes', 'breadcrumb', 'faq', 'scripts'];

export function zhDate(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  if (!match) throw new Error(`blog date must be YYYY-MM-DD, got ${iso}`);
  return `${match[1]}年${Number(match[2])}月${Number(match[3])}日`;
}

export function pagePosts(posts, perPage = POSTS_PER_PAGE_DEFAULT) {
  const size = Math.max(1, Number(perPage) || POSTS_PER_PAGE_DEFAULT);
  const pages = [];
  for (let i = 0; i < posts.length; i += size) pages.push(posts.slice(i, i + size));
  return pages.length ? pages : [[]];
}

function esc(value) {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Absent or null becomes []. A present value must be a string array; entries are
// trimmed, must be non-empty, and must be unique within the post.
function optionalStringList(meta, key, folder) {
  if (meta[key] == null) return [];
  if (!Array.isArray(meta[key])) throw new Error(`${folder}: ${key} must be an array of strings`);
  const seen = new Set();
  const out = [];
  for (const item of meta[key]) {
    if (typeof item !== 'string') throw new Error(`${folder}: ${key} must be an array of strings`);
    const text = item.trim();
    if (!text) throw new Error(`${folder}: ${key} entries must be non-empty strings`);
    if (seen.has(text)) throw new Error(`${folder}: duplicate ${key} entry "${text}"`);
    seen.add(text);
    out.push(text);
  }
  return out;
}

export function postSearchText(post) {
  const parts = [
    post.headline,
    post.title,
    post.summary,
    post.dek,
    post.subtitle,
    post.description,
    ...(Array.isArray(post.topics) ? post.topics : []),
    ...(Array.isArray(post.tags) ? post.tags : []),
    ...(Array.isArray(post.keywords) ? post.keywords : []),
  ];
  return parts
    .map((part) => (part == null ? '' : String(part).trim()))
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

// First-seen order across the posts this page renders, so a new post.json
// topics entry shows up as a pill without a template change.
export function topicCatalog(posts) {
  const counts = new Map();
  for (const post of posts) {
    for (const topic of post.topics || []) counts.set(topic, (counts.get(topic) || 0) + 1);
  }
  return [...counts].map(([name, count]) => ({ name, count }));
}

function assertPost(meta, folder) {
  for (const key of REQUIRED) {
    if (meta[key] == null || meta[key] === '') throw new Error(`${folder}: post.json missing ${key}`);
  }
  if (meta.slug !== folder) throw new Error(`${folder}: post.json slug is ${meta.slug}`);
  if (!/^[a-z0-9-]+$/.test(meta.slug)) throw new Error(`${folder}: slug must be kebab-case`);
  zhDate(meta.publishedAt);
  zhDate(meta.updatedAt);
  if (!Number.isInteger(meta.readingMinutes) || meta.readingMinutes < 1) throw new Error(`${folder}: readingMinutes must be a positive integer`);
  if (!Array.isArray(meta.tags) || !Array.isArray(meta.faq) || !Array.isArray(meta.scripts)) {
    throw new Error(`${folder}: tags, faq, and scripts must be arrays`);
  }
  for (const item of meta.faq) {
    if (!item || !item.q || !item.a) throw new Error(`${folder}: each faq item needs q and a`);
  }
  for (const file of meta.scripts) {
    if (typeof file !== 'string' || file.includes('/') || file.includes('..')) throw new Error(`${folder}: script names stay inside the post folder`);
  }
  meta.topics = optionalStringList(meta, 'topics', folder);
  meta.keywords = optionalStringList(meta, 'keywords', folder);
}

export function loadPosts(postsDir) {
  if (!existsSync(postsDir)) throw new Error(`blog posts directory missing: ${postsDir}`);
  const posts = [];
  for (const name of readdirSync(postsDir)) {
    const dir = join(postsDir, name);
    if (!statSync(dir).isDirectory()) continue;
    const metaPath = join(dir, 'post.json');
    if (!existsSync(metaPath)) continue;
    const meta = JSON.parse(readFileSync(metaPath, 'utf8'));
    assertPost(meta, name);
    const bodyPath = join(dir, 'body.html');
    if (!existsSync(bodyPath)) throw new Error(`${name}: body.html missing`);
    posts.push({ ...meta, dir, body: readFileSync(bodyPath, 'utf8') });
  }
  return posts
    .filter((post) => !post.draft)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt) || a.slug.localeCompare(b.slug));
}

export function loadBlog(postsDir) {
  const file = join(dirname(postsDir), 'blog.json');
  if (!existsSync(file)) throw new Error(`blog collection metadata missing: ${file}`);
  const blog = JSON.parse(readFileSync(file, 'utf8'));
  for (const key of ['title', 'name', 'description', 'dek', 'kicker', 'h1']) {
    if (!blog[key]) throw new Error(`blog.json missing ${key}`);
  }
  blog.ogImage = blog.ogImage || `${SITE_ORIGIN}/assets/brand/og-image.png`;
  blog.postsPerPage = blog.postsPerPage || POSTS_PER_PAGE_DEFAULT;
  return blog;
}

function registryOf(siteDir) {
  return JSON.parse(readFileSync(join(siteDir, 'assets/tools.json'), 'utf8'));
}

function mast(registry, path) {
  const inner = headerInner(registry, { path }).replace(/^/gm, '    ');
  return `  <header class="mast" data-site-header>\n${inner}\n  </header>`;
}

const FONTS = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600&family=Noto+Sans+TC:wght@400;500;700&family=Noto+Serif+TC:wght@600;700&family=Source+Serif+4:opsz,wght@8..60,600;8..60,700&display=swap';

function head({ title, description, canonical, ogType, image, jsonLd, prev, next }) {
  const neighbors = [
    prev ? `  <link rel="prev" href="${esc(prev)}">` : '',
    next ? `  <link rel="next" href="${esc(next)}">` : '',
  ].filter(Boolean).join('\n');
  return `<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${esc(canonical)}">${neighbors ? `\n${neighbors}` : ''}
  <meta name="theme-color" content="#000000">
  <meta property="og:site_name" content="News Chart">
  <meta property="og:locale" content="zh_HK">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${esc(canonical)}">
  <meta property="og:type" content="${esc(ogType)}">
  <meta property="og:image" content="${esc(image)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(description)}">
  <meta name="twitter:image" content="${esc(image)}">
  <link rel="icon" href="/assets/brand/favicon.svg?v=nc-2026-11-13" type="image/svg+xml">
  <link rel="icon" href="/assets/brand/favicon.ico?v=nc-2026-11-13" sizes="any">
  <link rel="apple-touch-icon" href="/assets/brand/apple-touch-icon.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="${FONTS}">
  <link rel="stylesheet" href="/assets/css/theme.css">
  <link rel="stylesheet" href="/assets/css/footer.css">
  <link rel="stylesheet" href="/assets/css/blog.css">
  <link rel="stylesheet" href="/assets/css/newsletter.css">
  <script type="application/ld+json">
${JSON.stringify(jsonLd, null, 2)}
  </script>
</head>`;
}

function articleJsonLd(post) {
  const url = `${SITE_ORIGIN}/blog/${post.slug}/`;
  const graph = [
    organizationNode(),
    {
      '@type': 'Article',
      '@id': `${url}#article`,
      headline: post.headline,
      name: post.headline,
      description: post.description,
      inLanguage: 'zh-Hant-HK',
      datePublished: post.publishedAt,
      dateModified: post.updatedAt,
      mainEntityOfPage: { '@type': 'WebPage', '@id': url },
      url,
      isAccessibleForFree: true,
      author: { '@type': 'Organization', name: 'News Chart', url: `${SITE_ORIGIN}/` },
      publisher: { '@id': `${SITE_ORIGIN}/#organization` },
    },
    {
      '@type': 'BreadcrumbList',
      '@id': `${url}#breadcrumb`,
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '首頁', item: `${SITE_ORIGIN}/` },
        { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE_ORIGIN}/blog/` },
        { '@type': 'ListItem', position: 3, name: post.breadcrumb, item: url },
      ],
    },
  ];
  if (post.faq.length) {
    graph.push({
      '@type': 'FAQPage',
      '@id': `${url}#faq`,
      mainEntity: post.faq.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: { '@type': 'Answer', text: item.a },
      })),
    });
  }
  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

function indexJsonLd(blog, posts) {
  const url = `${SITE_ORIGIN}/blog/`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      organizationNode(),
      {
        '@type': ['CollectionPage', 'Blog'],
        '@id': `${url}#page`,
        name: blog.name,
        headline: blog.name,
        description: blog.description,
        url,
        inLanguage: 'zh-Hant-HK',
        isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
        publisher: { '@id': `${SITE_ORIGIN}/#organization` },
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: posts.map((post, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            url: `${SITE_ORIGIN}/blog/${post.slug}/`,
            name: post.headline,
          })),
        },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${url}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '首頁', item: `${SITE_ORIGIN}/` },
          { '@type': 'ListItem', position: 2, name: 'Blog', item: url },
        ],
      },
    ],
  };
}

function topicPills(posts) {
  const all = `        <button type="button" class="topic-pill" data-topic="" aria-pressed="true">全部 <span class="pill-n">${posts.length}</span></button>`;
  const rest = topicCatalog(posts).map(({ name, count }) => (
    `        <button type="button" class="topic-pill" data-topic="${esc(name)}" aria-pressed="false">${esc(name)} <span class="pill-n">${count}</span></button>`
  ));
  return [all, ...rest].join('\n');
}

function card(post) {
  const topics = post.topics || [];
  const badges = topics.map((topic) => (
    `              <button type="button" class="topic-badge" data-topic="${esc(topic)}" aria-pressed="false">${esc(topic)}</button>`
  )).join('\n');
  const topicBlock = badges ? `\n            <div class="post-topics">\n${badges}\n            </div>` : '';
  return `        <li class="post-item" data-topics="${esc(JSON.stringify(topics))}" data-search="${esc(postSearchText(post))}">
          <article class="post-card">
            <a class="post-card-link" href="/blog/${esc(post.slug)}/">
              <p class="post-meta"><span>${esc(post.category)}</span><span>${esc(zhDate(post.publishedAt))}</span><span>約 ${post.readingMinutes} 分鐘閱讀</span></p>
              <h2>${esc(post.headline)}</h2>
              <p>${esc(post.summary)}</p>
            </a>${topicBlock}
            <a class="post-go" href="/blog/${esc(post.slug)}/">閱讀文章 →</a>
          </article>
        </li>`;
}

export function renderIndex(blog, posts, registry) {
  const canonical = `${SITE_ORIGIN}/blog/`;
  return `<!doctype html>
<html lang="zh-Hant-HK">
${head({
    title: blog.title,
    description: blog.description,
    canonical,
    ogType: 'website',
    image: blog.ogImage,
    jsonLd: indexJsonLd(blog, posts),
  })}
<body>
${mast(registry, '/blog/')}

  <main class="container">
    <nav class="crumbs" aria-label="麵包屑">
      <a href="/">首頁</a><span class="sep">/</span><span>Blog</span>
    </nav>
    <header class="hero">
      <p class="kicker">${esc(blog.kicker)}</p>
      <h1>${esc(blog.h1)}</h1>
      <p class="dek">${esc(blog.dek)}</p>
    </header>
    <div class="blog-index" data-blog-index>
      <div class="topic-pills" role="group" aria-label="主題篩選">
${topicPills(posts)}
      </div>
      <form class="blog-search" role="search" action="/blog/" method="get">
        <label class="field">
          <span>搜尋</span>
          <input class="input" id="blog-q" name="q" type="search" placeholder="搜尋標題、摘要、主題或關鍵字" autocomplete="off" enterkeyhint="search">
        </label>
      </form>
      <p class="result-count" data-result-count aria-live="polite">共 <span class="num" data-result-n>${posts.length}</span> 篇</p>
      <div class="empty-state" data-empty hidden>
        <p>沒有符合的文章。</p>
        <button type="button" class="blog-reset" data-reset>重設篩選</button>
      </div>
      <ul class="post-list" data-post-list>
${posts.map(card).join('\n')}
      </ul>
    </div>
  </main>

  ${footerBlock(registry)}
  <script type="module" src="/assets/js/blog.js"></script>
  <script type="module" src="/assets/js/site.js"></script>
</body>
</html>
`;
}

// loadPosts is newest-first (publishedAt desc, slug asc). 上一篇 is the older
// neighbor, the next item in that list. 下一篇 is the newer neighbor.
function navHref(post) {
  return `/blog/${esc(post.slug)}/`;
}

function navAbs(post) {
  return `${SITE_ORIGIN}/blog/${post.slug}/`;
}

function topSide(kind, target) {
  const label = kind === 'prev' ? '← 上一篇' : '下一篇 →';
  const cls = kind === 'prev' ? 'postnav-prev' : 'postnav-next';
  if (!target) return `<span class="${cls} is-disabled" aria-disabled="true">${label}</span>`;
  return `<a class="${cls}" href="${navHref(target)}">${label}</a>`;
}

function bottomSide(kind, target) {
  const label = kind === 'prev' ? '← 上一篇' : '下一篇 →';
  const edge = kind === 'prev' ? '已是最舊一篇' : '已是最新一篇';
  const cls = kind === 'prev' ? 'postnav-card postnav-card-prev' : 'postnav-card postnav-card-next';
  const title = target ? esc(target.breadcrumb || target.headline) : edge;
  const inner = `<span class="postnav-k">${label}</span><span class="postnav-title">${title}</span>`;
  if (!target) return `<span class="${cls} is-disabled" aria-disabled="true">${inner}</span>`;
  return `<a class="${cls}" href="${navHref(target)}">${inner}</a>`;
}

function topNav(older, newer) {
  return `<nav class="postnav" aria-label="文章導航">
  ${topSide('prev', older)}
  ${topSide('next', newer)}
</nav>`;
}

function bottomNav(older, newer) {
  return `<nav class="postnav-cards" aria-label="更多文章">
  ${bottomSide('prev', older)}
  ${bottomSide('next', newer)}
</nav>`;
}

function withIndent(block, indent) {
  return block.split('\n').map((line) => (line ? indent + line : line)).join('\n');
}

function lineIndent(html, index) {
  const lineStart = html.lastIndexOf('\n', index - 1) + 1;
  return (/^[ \t]*/.exec(html.slice(lineStart, index)) || [''])[0];
}

// Top bar sits on the line after .hero .byline (or after .hero when a note has no byline).
// Bottom cards sit above .nl-slot. The source body is left unchanged.
export function insertArticleNav(body, { older = null, newer = null } = {}) {
  let html = String(body);
  const hero = /<header\b[^>]*class="[^"]*\bhero\b[^"]*"[^>]*>/.exec(html);
  if (!hero) throw new Error('blog article is missing .hero');
  const heroOpenEnd = hero.index + hero[0].length;
  const heroClose = html.indexOf('</header>', heroOpenEnd);
  if (heroClose < 0) throw new Error('blog article .hero is unclosed');
  const byline = /<p class="byline">[\s\S]*?<\/p>/.exec(html.slice(heroOpenEnd, heroClose));
  const top = topNav(older, newer);
  if (byline) {
    const at = heroOpenEnd + byline.index + byline[0].length;
    html = html.slice(0, at) + '\n' + withIndent(top, lineIndent(html, heroOpenEnd + byline.index)) + html.slice(at);
  } else {
    const at = heroClose + '</header>'.length;
    html = html.slice(0, at) + '\n\n' + withIndent(top, lineIndent(html, hero.index)) + html.slice(at);
  }
  const bottom = withIndent(bottomNav(older, newer), '');
  const slot = /<div class="nl-slot"/.exec(html);
  if (slot) {
    const indent = lineIndent(html, slot.index);
    html = html.slice(0, slot.index) + withIndent(bottomNav(older, newer), indent) + '\n\n' + html.slice(slot.index);
  } else {
    html = html.replace(/\s*$/, '') + '\n' + bottom + '\n';
  }
  return html;
}

export function renderArticle(post, registry, { older = null, newer = null } = {}) {
  const canonical = `${SITE_ORIGIN}/blog/${post.slug}/`;
  const scripts = ['/assets/js/blog.js', ...(post.scripts || []).map((file) => `/blog/${post.slug}/${file}`), '/assets/js/site.js'];
  const body = insertArticleNav(post.body.replace(/\s+$/, ''), { older, newer });
  return `<!doctype html>
<html lang="zh-Hant-HK">
${head({
    title: post.title,
    description: post.description,
    canonical,
    ogType: 'article',
    image: post.ogImage || `${SITE_ORIGIN}/assets/brand/og-image.png`,
    jsonLd: articleJsonLd(post),
    prev: older ? navAbs(older) : '',
    next: newer ? navAbs(newer) : '',
  })}
<body>
${mast(registry, `/blog/${post.slug}/`)}

  <main class="container">
${body}
  </main>

  ${footerBlock(registry)}
${scripts.map((src) => `  <script type="module" src="${src}"></script>`).join('\n')}
</body>
</html>
`;
}

export function buildBlog(siteDir, { postsDir } = {}) {
  const postsRoot = resolve(postsDir || join(siteDir, 'blog/posts'));
  const blog = loadBlog(postsRoot);
  const registry = registryOf(siteDir);
  const posts = loadPosts(postsRoot);
  const pages = pagePosts(posts, blog.postsPerPage);
  const files = new Map();
  pages.forEach((slice, index) => {
    const html = renderIndex(blog, slice, registry);
    const rel = index === 0 ? 'blog/index.html' : `blog/page/${index + 1}/index.html`;
    files.set(rel, html);
  });
  posts.forEach((post, index) => {
    const older = posts[index + 1] || null;
    const newer = index > 0 ? posts[index - 1] : null;
    files.set(`blog/${post.slug}/index.html`, renderArticle(post, registry, { older, newer }));
    for (const file of post.scripts) {
      files.set(`blog/${post.slug}/${file}`, readFileSync(join(post.dir, file), 'utf8'));
    }
  });
  return files;
}

export function writeBlog(siteDir, opts = {}) {
  const files = buildBlog(siteDir, opts);
  for (const [rel, data] of files) {
    const abs = join(siteDir, rel);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, data);
  }
  return files;
}

export function blogDrift(siteDir, opts = {}) {
  let files;
  try {
    files = buildBlog(siteDir, opts);
  } catch (error) {
    return [error.message];
  }
  const problems = [];
  for (const [rel, data] of files) {
    const abs = join(siteDir, rel);
    if (!existsSync(abs)) problems.push(`${rel} is missing (node scripts/build-blog.mjs)`);
    else if (readFileSync(abs, 'utf8') !== String(data)) problems.push(`${rel} is stale (node scripts/build-blog.mjs)`);
  }
  return problems;
}
