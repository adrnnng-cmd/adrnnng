// Blog preflight for pages that are about to go live.
// Checks compiled /blog/index.html, /blog/page/N/, and /blog/<slug>/:
//   1. meta, Open Graph, Twitter, and Article JSON-LD descriptions match post.json
//   2. title, H1, canonical, and description belong to this article, not another post
//   3. no draft / preview / internal-review wording in meta, JSON-LD, or visible text
//   4. internal links (root-relative, page-relative, and https://news-chart.com) resolve
//
// Cross-post comparisons are normal in a description sentence that also names this
// article ("對比標普500"). Title and H1 are stricter: another article's index name
// or publisher line there is a paste error. Colloquial shortenings such as 恒指,
// 納指, and 國指 are not treated as another article's name. "S&P Dow Jones Indices"
// is the index house for both the S&P 500 and the Dow, not a Dow Jones paste.
// Exit 1 when run directly. `check-site.mjs` reports the same problems.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadPosts } from './blog.mjs';
import { SITE_ORIGIN } from './seo-meta.mjs';

const GENERIC_NAMES = new Set([
  '指數拆解', '美股', '港股', 'A股', 'ETF', '權重與調整', '全球', '波動率',
  '韓股', '日股', '台股', '權重', '成分股', '半導體', '指數', '拆解',
]);

// Extra public names that are not the topic string. "Dow Jones" is the one that
// landed in the Nikkei description; the topic on that post is "道瓊斯指數".
const ALIASES = [
  { when: /dow-jones|djia|道瓊/, names: ['Dow Jones', 'DIA', '道指', '道瓊斯'] },
  { when: /sp500|標普/, names: ['S&P 500', 'S&P500', 'SPX', 'IVV'] },
  { when: /nikkei|日經/, names: ['Nikkei 225', 'Nikkei'] },
  { when: /qqq|nasdaq-100|納斯達克/, names: ['Nasdaq-100', 'Nasdaq 100', 'QQQM'] },
  { when: /russell|羅素/, names: ['Russell 2000'] },
  { when: /sox|費城|費半/, names: ['SOXX', 'SMH'] },
  { when: /ftse-china-a50|富時中國a50/, names: ['FTSE China A50'] },
  { when: /msci-world|msci世界|世界指數/, names: ['MSCI World'] },
  { when: /taiex|台灣加權/, names: ['TAIEX', 'EWT'] },
  { when: /csi-300|csi 300|滬深300/, names: ['CSI 300'] },
];

const PUBLISHERS = [
  { when: /dow-jones|djia|道瓊|sp500|標普/, phrase: 'State Street' },
  { when: /dow-jones|djia|道瓊|sp500|標普/, phrase: 'S&P Dow Jones Indices' },
  { when: /sp500|標普/, phrase: 'Vanguard' },
  { when: /(?:^|[^a-z0-9])hsi([^a-z0-9]|$)|hstech|hscei|恒生/, phrase: '恒生指數公司' },
  { when: /nikkei|日經/, phrase: '日本經濟新聞社' },
  { when: /qqq|nasdaq-100|納斯達克/, phrase: 'Invesco' },
  { when: /sox|費城|費半/, phrase: 'VanEck' },
  { when: /csi-300|csi 300|滬深300/, phrase: '中證指數' },
  { when: /vix|恐慌指數/, phrase: 'Cboe' },
];

const BANNED = [
  { label: '預覽', re: /預覽/ },
  { label: '草稿', re: /草稿/ },
  { label: '草案', re: /草案/ },
  { label: '待上線', re: /待上線/ },
  { label: '尚未上線', re: /尚未上線/ },
  { label: '爭取', re: /爭取/ },
  { label: 'preview', re: /(?<![a-z])preview(?![a-z])/i },
  { label: 'draft', re: /(?<![a-z])draft(?![a-z])/i },
  { label: 'not published', re: /(?<![a-z])not published(?![a-z])/i },
];

function decodeHtml(value) {
  return String(value)
    .replace(/&quot;/g, '"')
    .replace(/&#34;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function attr(tag, name) {
  const match = new RegExp(`\\b${name}\\s*=\\s*(["'])([\\s\\S]*?)\\1`, 'i').exec(tag);
  return match ? match[2] : '';
}

function metaContent(html, attrName, key) {
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    if (attr(match[0], attrName) !== key) continue;
    return decodeHtml(attr(match[0], 'content'));
  }
  return '';
}

function titleText(html) {
  const match = /<title>([^<]*)<\/title>/i.exec(html);
  return match ? decodeHtml(match[1]).trim() : '';
}

function h1Text(html) {
  const match = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
  if (!match) return '';
  return decodeHtml(match[1].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
}

function canonicalHref(html) {
  for (const match of html.matchAll(/<link\b[^>]*>/gi)) {
    if (attr(match[0], 'rel').toLowerCase() !== 'canonical') continue;
    return decodeHtml(attr(match[0], 'href')).trim();
  }
  return '';
}

function jsonLdNodes(html) {
  const nodes = [];
  const errors = [];
  for (const match of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const data = JSON.parse(match[1]);
      if (Array.isArray(data?.['@graph'])) nodes.push(...data['@graph']);
      else if (data && typeof data === 'object') nodes.push(data);
    } catch {
      errors.push('invalid JSON-LD');
    }
  }
  return { nodes, errors };
}

function isType(node, type) {
  return [].concat(node?.['@type'] || []).includes(type);
}

function jsonStrings(node, out = []) {
  if (typeof node === 'string') out.push(node);
  else if (Array.isArray(node)) for (const item of node) jsonStrings(item, out);
  else if (node && typeof node === 'object') for (const value of Object.values(node)) jsonStrings(value, out);
  return out;
}

function visibleText(html) {
  const stripped = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ');
  const body = /<body\b[^>]*>([\s\S]*)<\/body>/i.exec(stripped);
  const source = body ? body[1] : '';
  return decodeHtml(source.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function commentText(html) {
  return [...html.matchAll(/<!--([\s\S]*?)-->/g)].map((match) => match[1]).join('\n');
}

function identityBlob(post) {
  return [post.slug, ...(post.topics || []), ...(post.tags || []), ...(post.keywords || [])]
    .join('\n')
    .toLowerCase();
}

function profile(post) {
  const blob = identityBlob(post);
  const names = new Set();
  for (const value of [...(post.topics || []), ...(post.tags || []), ...(post.keywords || [])]) {
    const text = String(value).trim();
    if (text.length < 2 || GENERIC_NAMES.has(text)) continue;
    names.add(text);
  }
  for (const rule of ALIASES) {
    if (!rule.when.test(blob)) continue;
    for (const name of rule.names) names.add(name);
  }
  const publisherPhrases = new Set();
  for (const rule of PUBLISHERS) {
    if (rule.when.test(blob)) publisherPhrases.add(rule.phrase);
  }
  return { ...post, names, publisherPhrases };
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function namePattern(name) {
  const body = escapeRegExp(name).replace(/ /g, '\\s+');
  if (name === '恒生指數') return /恒生指數(?!公司)/;
  if (/[A-Za-z]/.test(name)) return new RegExp(`(?<![A-Za-z0-9])${body}(?![A-Za-z0-9])`, 'i');
  return null;
}

function includesName(text, name) {
  if (!text || !name) return false;
  const pattern = namePattern(name);
  if (pattern) return pattern.test(text);
  return text.includes(name);
}

function includesPhrase(text, phrase) {
  if (!text || !phrase) return false;
  if (/[A-Za-z]/.test(phrase)) {
    const body = escapeRegExp(phrase).replace(/ /g, '\\s+');
    return new RegExp(`(?<![A-Za-z0-9])${body}(?![A-Za-z0-9])`, 'i').test(text);
  }
  return text.includes(phrase);
}

function stripPhrase(text, phrase) {
  if (!/[A-Za-z]/.test(phrase)) return text.split(phrase).join(' ');
  const body = escapeRegExp(phrase).replace(/ /g, '\\s+');
  return text.replace(new RegExp(`(?<![A-Za-z0-9])${body}(?![A-Za-z0-9])`, 'gi'), ' ');
}

function sentencesOf(text) {
  const parts = String(text || '').split(/(?<=[。！？])/u);
  return parts.map((part) => part.trim()).filter(Boolean);
}

function dedupeHits(hits) {
  const uniq = [];
  for (const hit of hits) {
    if (uniq.some((kept) => kept.name === hit.name && kept.owner === hit.owner)) continue;
    uniq.push(hit);
  }
  return uniq.filter((hit) => !uniq.some((other) => (
    other !== hit
    && other.owner === hit.owner
    && other.name.length > hit.name.length
    && other.name.includes(hit.name)
  )));
}

function foreignHits(text, post, posts, { allowComparison }) {
  const chunks = allowComparison ? sentencesOf(text) : [String(text || '')];
  const hits = [];
  for (const chunk of chunks) {
    if (!chunk) continue;
    if (allowComparison && [...post.names].some((name) => includesName(chunk, name))) continue;
    const stripped = [...post.publisherPhrases].reduce((value, phrase) => stripPhrase(value, phrase), chunk);
    for (const other of posts) {
      if (other.slug === post.slug) continue;
      for (const name of other.names) {
        if (post.names.has(name)) continue;
        if (includesName(stripped, name)) hits.push({ name, owner: other.slug });
      }
      for (const phrase of other.publisherPhrases) {
        if (post.publisherPhrases.has(phrase)) continue;
        if (includesPhrase(chunk, phrase)) hits.push({ name: phrase, owner: other.slug });
      }
    }
  }
  return dedupeHits(hits);
}

function groupHits(hits) {
  const byOwner = new Map();
  for (const hit of hits) {
    if (!byOwner.has(hit.owner)) byOwner.set(hit.owner, []);
    if (!byOwner.get(hit.owner).includes(hit.name)) byOwner.get(hit.owner).push(hit.name);
  }
  return [...byOwner];
}

function attributionClauses(description) {
  return [...String(description || '').matchAll(/資料來自[^。]{8,300}。/g)].map((match) => match[0]);
}

function clauseAllowed(clause, target, posts) {
  if (![...target.publisherPhrases].some((phrase) => includesPhrase(clause, phrase))) return false;
  for (const other of posts) {
    if (other.slug === target.slug) continue;
    for (const name of other.names) {
      if (target.names.has(name)) continue;
      if (includesName(clause, name)) return false;
    }
  }
  return true;
}

function articleProblems(rel, html, post, posts) {
  const problems = [];
  const htmlTitle = titleText(html);
  const h1 = h1Text(html);
  const canonical = canonicalHref(html);
  const expectedCanonical = `${SITE_ORIGIN}/blog/${post.slug}/`;
  const { nodes, errors } = jsonLdNodes(html);
  for (const error of errors) problems.push(`${rel}: ${error}`);
  const article = nodes.find((node) => isType(node, 'Article'));
  const jsonDescription = article ? (article.description ?? '') : undefined;
  const slots = {
    'meta description': metaContent(html, 'name', 'description'),
    'og:description': metaContent(html, 'property', 'og:description'),
    'twitter:description': metaContent(html, 'name', 'twitter:description'),
    'Article JSON-LD description': jsonDescription === undefined ? '' : String(jsonDescription),
  };
  if (!article) problems.push(`${rel}: missing Article JSON-LD description`);
  const mismatched = Object.entries(slots).filter(([, value]) => value !== post.description).map(([label]) => label);
  if (mismatched.length) problems.push(`${rel}: ${mismatched.join(', ')} must match post.json description`);
  if (htmlTitle !== post.title) problems.push(`${rel}: <title> must match post.json title`);
  if (h1 !== post.headline) problems.push(`${rel}: <h1> must match post.json headline`);
  if (canonical !== expectedCanonical) {
    const owner = posts.find((other) => canonical === `${SITE_ORIGIN}/blog/${other.slug}/`);
    problems.push(owner
      ? `${rel}: canonical points at ${owner.slug} instead of ${post.slug}`
      : `${rel}: canonical must be ${expectedCanonical}`);
  }

  if (post.names.size === 0) {
    problems.push(`${rel}: no topic, tag, or index name to confirm the subject`);
  } else {
    const fields = [
      ['title', htmlTitle, false],
      ['H1', h1, false],
      ['description', post.description, true],
    ];
    for (const value of new Set(Object.values(slots))) {
      if (value && value !== post.description) fields.push(['description', value, true]);
    }
    for (const [label, value, allowComparison] of fields) {
      if (![...post.names].some((name) => includesName(value, name))) {
        const sample = [...post.names].slice(0, 6).join(', ');
        problems.push(`${rel}: ${label} does not name this article (expected one of: ${sample})`);
      }
      const hits = foreignHits(value, post, posts, { allowComparison });
      for (const [owner, names] of groupHits(hits)) {
        const list = names.join(', ');
        problems.push(allowComparison
          ? `${rel}: ${label} mentions ${list} from ${owner} without naming this article in that sentence`
          : `${rel}: ${label} mentions ${list} from ${owner}`);
      }
    }
  }

  for (const other of posts) {
    if (other.slug === post.slug) continue;
    if (post.description && post.description === other.description) {
      problems.push(`${rel}: description is copied from ${other.slug}`);
    } else if (other.description && other.description.length >= 40 && post.description.includes(other.description)) {
      problems.push(`${rel}: description contains the full description of ${other.slug}`);
    }
    if (post.title && post.title === other.title) problems.push(`${rel}: title is copied from ${other.slug}`);
    if (post.headline && post.headline === other.headline) problems.push(`${rel}: H1 is copied from ${other.slug}`);
    const seen = new Set();
    for (const clause of attributionClauses(other.description)) {
      if (seen.has(clause) || !post.description.includes(clause)) continue;
      seen.add(clause);
      if (clauseAllowed(clause, post, posts)) continue;
      const excerpt = clause.length > 80 ? `${clause.slice(0, 80)}…` : clause;
      problems.push(`${rel}: description copies ${other.slug}'s source line "${excerpt}"`);
    }
  }
  return problems;
}

function draftProblems(rel, html) {
  const { nodes } = jsonLdNodes(html);
  const meta = [...html.matchAll(/<meta\b[^>]*>/gi)].map((match) => decodeHtml(attr(match[0], 'content'))).join('\n');
  const surfaces = [
    ['title', titleText(html)],
    ['meta', meta],
    ['JSON-LD', jsonStrings(nodes).join('\n')],
    ['body', visibleText(html)],
    ['comment', commentText(html)],
  ];
  const problems = [];
  for (const { label, re } of BANNED) {
    const where = surfaces.filter(([, text]) => re.test(text)).map(([name]) => name);
    if (where.length) problems.push(`${rel}: ${where.join(', ')} contains "${label}"`);
  }
  return problems;
}

function listArticleSlugs(siteDir) {
  const blog = join(siteDir, 'blog');
  if (!existsSync(blog)) return [];
  const slugs = [];
  for (const name of readdirSync(blog)) {
    if (name === 'posts' || name === 'page') continue;
    const page = join(blog, name, 'index.html');
    if (existsSync(page) && statSync(page).isFile()) slugs.push(name);
  }
  return slugs.sort();
}

function listIndexRels(siteDir) {
  const rels = [];
  if (existsSync(join(siteDir, 'blog/index.html'))) rels.push('blog/index.html');
  const pageDir = join(siteDir, 'blog/page');
  if (!existsSync(pageDir)) return rels;
  for (const name of readdirSync(pageDir)) {
    const nested = join(pageDir, name, 'index.html');
    if (existsSync(nested)) rels.push(`blog/page/${name}/index.html`);
  }
  return rels;
}

function reservedPrefixes(siteDir) {
  const file = join(siteDir, 'assets/tools.json');
  if (!existsSync(file)) return [];
  try {
    const registry = JSON.parse(readFileSync(file, 'utf8'));
    return (registry.tools || [])
      .filter((tool) => tool.owner === 'news-analyst' && typeof tool.href === 'string')
      .map((tool) => tool.href.replace(/\/+$/, '') || '/')
      .filter((href) => href.startsWith('/'));
  } catch {
    return [];
  }
}

function isDynamic(pathname, reserved) {
  let path = pathname;
  try { path = decodeURIComponent(pathname); } catch { return false; }
  const bare = path.replace(/\/+$/, '') || '/';
  return ['/news', '/latest', ...reserved].some((prefix) => bare === prefix || bare.startsWith(`${prefix}/`));
}

function pagePath(rel) {
  if (rel === 'index.html') return '/';
  if (rel.endsWith('/index.html')) return `/${rel.slice(0, -'index.html'.length)}`;
  return `/${rel}`;
}

function routeFile(siteDir, pathname) {
  let path = pathname;
  try { path = decodeURIComponent(pathname); } catch { return ''; }
  if (path.includes('\0')) return '';
  if (path === '/') return existsSync(join(siteDir, 'index.html')) ? join(siteDir, 'index.html') : '';
  const rel = path.replace(/^\/+/, '').replace(/\/+$/, '');
  if (!rel || rel.split('/').includes('..')) return '';
  const root = resolve(siteDir);
  const abs = resolve(root, rel);
  if (abs !== root && !abs.startsWith(root + sep)) return '';
  if (existsSync(abs) && statSync(abs).isFile()) return abs;
  const index = join(abs, 'index.html');
  return existsSync(index) ? index : '';
}

function hasAnchor(html, id) {
  return html.includes(`id="${id}"`) || html.includes(`id='${id}'`) || html.includes(`name="${id}"`);
}

function linkProblems(siteDir, rel, html, reserved, cache) {
  const problems = [];
  const seen = new Set();
  for (const match of html.matchAll(/<(a|link)\b[^>]*>/gi)) {
    const href = decodeHtml(attr(match[0], 'href')).trim();
    if (!href || seen.has(href) || /^(mailto:|javascript:|data:|tel:)/i.test(href)) continue;
    seen.add(href);
    let url;
    try {
      const base = new URL(pagePath(rel), `${SITE_ORIGIN}/`);
      url = new URL(href.startsWith('//') ? `https:${href}` : href, base);
    } catch {
      problems.push(`${rel}: broken internal link ${href}`);
      continue;
    }
    const host = url.hostname.toLowerCase();
    if (host !== 'news-chart.com' && host !== 'www.news-chart.com') continue;
    if (isDynamic(url.pathname, reserved)) continue;
    const file = routeFile(siteDir, url.pathname);
    if (!file) {
      problems.push(`${rel}: broken internal link ${href}`);
      continue;
    }
    const rawHash = url.hash.replace(/^#/, '');
    if (!rawHash) continue;
    let id = rawHash;
    try { id = decodeURIComponent(rawHash); } catch { /* keep the raw fragment */ }
    let target = cache.get(file);
    if (target === undefined) {
      target = readFileSync(file, 'utf8');
      cache.set(file, target);
    }
    if (!hasAnchor(target, id)) problems.push(`${rel}: broken anchor #${id} (${href})`);
  }
  return problems;
}

function run(siteDir) {
  const posts = loadPosts(join(siteDir, 'blog/posts')).map(profile);
  const published = new Set(posts.map((post) => post.slug));
  const compiled = listArticleSlugs(siteDir);
  const problems = [];
  for (const slug of published) {
    if (!compiled.includes(slug)) problems.push(`blog/${slug}/index.html is missing`);
  }
  for (const slug of compiled) {
    if (!published.has(slug)) problems.push(`blog/${slug}/index.html has no published post`);
  }
  const pages = new Set(listIndexRels(siteDir));
  if (!pages.has('blog/index.html')) problems.push('blog/index.html is missing');
  for (const slug of compiled) pages.add(`blog/${slug}/index.html`);
  const html = new Map();
  const read = (rel) => {
    if (!html.has(rel)) {
      const abs = join(siteDir, rel);
      html.set(rel, existsSync(abs) ? readFileSync(abs, 'utf8') : '');
    }
    return html.get(rel);
  };
  for (const post of posts) {
    const rel = `blog/${post.slug}/index.html`;
    if (!compiled.includes(post.slug)) continue;
    problems.push(...articleProblems(rel, read(rel), post, posts));
  }
  const reserved = reservedPrefixes(siteDir);
  const cache = new Map();
  for (const rel of pages) {
    const text = read(rel);
    if (!text) continue;
    problems.push(...draftProblems(rel, text));
    problems.push(...linkProblems(siteDir, rel, text, reserved, cache));
  }
  return [...new Set(problems)];
}

export function blogPreflight(siteDir) {
  try {
    return run(resolve(siteDir));
  } catch (error) {
    return [error.message];
  }
}

const entry = process.argv[1] ? pathToFileURL(resolve(process.argv[1])).href : '';
if (import.meta.url === entry) {
  const site = resolve(process.argv[2] || '.');
  const problems = blogPreflight(site);
  if (problems.length) {
    console.error(`${problems.length} blog preflight problem(s):`);
    for (const problem of problems) console.error(`  ✗ ${problem}`);
    process.exit(1);
  }
  console.log('blog preflight passed');
}
