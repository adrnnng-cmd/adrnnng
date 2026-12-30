// Markup for the shared header, footer and the four homepage doors, as pure string functions.
//
// Two callers render the same markup: the browser (site.js, home.js) and scripts/static-chrome.mjs, which writes
// it into the committed HTML so that the four canonical links (/backtest/ /movers/ /politician-tracker/ /news/)
// are real <a href> in view-source and work with scripting off. The browser then hydrates those anchors in place
// instead of replacing them. Nothing here touches the DOM, so Node can import it.
import { newsDoorCaption } from './latest.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function isActive(href, path) {
  if (!href) return false;
  if (href === '/') return path === '/' || path === '/index.html';
  return path === href || path.startsWith(href);
}

/**
 * Shared top menu. Labels, order, and hrefs are fixed so /news/ can match this
 * markup without reading tools.json titles. The footer keeps the same order;
 * the /blog/ footer label is 投資指南, while the top menu stays Blog.
 * `home` and `toggle` are accepted and ignored: every page shows all five links,
 * and the Menu button is in the markup (site.js only binds the click).
 */
export const BLOG_LINK = { href: '/blog/', label: 'Blog' };

/** Footer 欄目 label for /blog/. The top menu keeps BLOG_LINK. */
export const FOOTER_BLOG_LINK = { href: BLOG_LINK.href, label: '投資指南' };

export const TOP_NAV = [
  { href: '/news/', label: '晨報' },
  { href: '/movers/', label: '港股異動' },
  { href: '/politician-tracker/', label: '政治人物持股動向' },
  { href: '/backtest/', label: '策略回測' },
  BLOG_LINK,
];

/** Inner HTML of <header data-site-header>. */
export function headerInner(reg, { path = '', date = '' } = {}) {
  const link = (item) => `<a href="${esc(item.href)}"${isActive(item.href, path) ? ' aria-current="page"' : ''}>${esc(item.label)}</a>`;
  return [
    '<div class="wrap mast-in">',
    `  <a class="logo" href="/" aria-label="${esc(reg.site.name)} home"><img class="mark" src="/assets/brand/news-chart-white.svg" alt="${esc(reg.site.name)}" height="17"></a>`,
    '  <button class="nav-toggle" aria-label="Menu" aria-expanded="false"><span></span></button>',
    '  <div class="mast-r">',
    `    <span class="d">${date ? `${esc(date)} · HKT` : ''}</span>`,
    ...TOP_NAV.map((item) => `    ${link(item)}`),
    '  </div>',
    '</div>',
  ].join('\n');
}

/** The merged About and Contact page. It is a footer destination, not a top-menu item. */
export const ABOUT_LINK = { href: '/about/', label: '關於與聯絡' };

/** Verified outbound channels, in display order. The footer and the /about/ channel grid both read this list. */
export const PUBLIC_LINKS = [
  { id: 'newsletter', label: '電子報', href: 'https://buttondown.com/news-chart', handle: 'Buttondown 免費訂閱' },
  { id: 'substack', label: 'Substack', href: 'https://newschart.substack.com/', handle: 'newschart.substack.com' },
  { id: 'youtube', label: 'YouTube', href: 'https://www.youtube.com/@news-chart', handle: '@news-chart' },
  { id: 'instagram', label: 'Instagram', href: 'https://www.instagram.com/news_chart/', handle: '@news_chart' },
  { id: 'facebook', label: 'Facebook', href: 'https://www.facebook.com/profile.php?id=61598150613108', handle: 'News Chart' },
  { id: 'threads', label: 'Threads', href: 'https://www.threads.com/@news_chart', handle: '@news_chart' },
];

// Single-path 24px glyphs. The five brand marks are from Simple Icons (CC0 1.0); the envelope is drawn for this site.
const CHANNEL_PATHS = {
  newsletter: 'M1.5 4h21v16h-21V4Zm2.25 3.95v9.8h16.5v-9.8L12 14.6 3.75 7.95ZM5.2 6.25 12 11.7l6.8-5.45H5.2Z',
  substack: 'M22.539 8.242H1.46V5.406h21.08v2.836zM1.46 10.812V24L12 18.11 22.54 24V10.812H1.46zM22.54 0H1.46v2.836h21.08V0z',
  youtube: 'M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z',
  instagram: 'M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077',
  facebook: 'M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z',
  threads: 'M18.263 11.097c-.03-3.486-1.92-5.586-5.111-5.586-2.13 0-3.922.963-4.863 2.499l2.062 1.438c.535-.843 1.272-1.543 2.628-1.543 1.528 0 2.318.85 2.544 2.431a15 15 0 0 0-2.236-.173c-4.125 0-6.068 1.867-6.068 4.336s1.943 3.99 4.804 3.99c3.139 0 5.013-2.115 5.781-4.735.798.361 1.348 1.204 1.348 2.47 0 3.387-3.907 5.232-7.22 5.232-4.885 0-8.077-3.207-8.077-8.424 0-6.392 4.223-10.487 9.9-10.487 3.808 0 5.69 1.671 6.97 3.914l2.108-1.475C21.44 2.078 18.331 0 13.663 0 6.227 0 1.168 5.277 1.168 12.934c0 7 4.953 11.066 10.856 11.066 4.878 0 9.809-2.846 9.809-7.716 0-2.545-1.46-4.231-3.569-5.187m-6.33 4.855c-1.077 0-2.026-.512-2.026-1.453 0-1.483 1.822-1.934 3.606-1.934.678 0 1.34.045 1.927.173-.422 1.927-1.671 3.215-3.508 3.214Z',
};

// width and height are attributes so an icon keeps its size if the stylesheet is late or an old copy is cached.
export function channelIcon(id, size = 16) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd" aria-hidden="true" focusable="false"><path d="${CHANNEL_PATHS[id]}"/></svg>`;
}

/** Top-menu sections in menu order, any other live registry tool, then 投資指南 and About. */
export function footerSections(reg) {
  const inMenu = new Set(TOP_NAV.map((item) => item.href));
  const extra = reg.tools.filter((t) => t.href && !inMenu.has(t.href)).map((t) => ({ href: t.href, label: t.zh || t.title }));
  return [...TOP_NAV.filter((item) => item !== BLOG_LINK), ...extra, FOOTER_BLOG_LINK, ABOUT_LINK];
}

/** Inner HTML of <footer data-site-footer>, the same on every page. Styles: /assets/css/footer.css. */
export function footerInner(reg) {
  const name = esc(reg.site.name);
  return [
    '<div class="wrap">',
    '  <div class="sf-top">',
    '    <div class="sf-brand">',
    `      <a class="sf-mark" href="/" aria-label="${name} 首頁"><img src="/assets/brand/news-chart.svg" alt="${name}" width="163" height="24"></a>`,
    '      <p class="sf-tag">港股美股早報，<span>每朝 9 點前</span></p>',
    '    </div>',
    '    <nav class="sf-col sf-sections" aria-labelledby="sf-sections-h">',
    '      <p class="sf-h" id="sf-sections-h">欄目</p>',
    '      <ul>',
    ...footerSections(reg).map((item) => `        <li><a href="${esc(item.href)}">${esc(item.label)}</a></li>`),
    '      </ul>',
    '    </nav>',
    '    <nav class="sf-col sf-channels" aria-labelledby="sf-channels-h">',
    '      <p class="sf-h" id="sf-channels-h">官方頻道</p>',
    '      <ul>',
    ...PUBLIC_LINKS.map((link) => `        <li><a href="${esc(link.href)}" target="_blank" rel="noopener noreferrer">${channelIcon(link.id)}<span>${esc(link.label)}</span></a></li>`),
    '      </ul>',
    '    </nav>',
    '  </div>',
    '  <div class="sf-fine">',
    '    <p>內容僅供研究及教育用途，不構成投資建議。回測結果屬假設性質，不代表未來表現。</p>',
    `    <p class="sf-about"><a href="${ABOUT_LINK.href}">${ABOUT_LINK.label}</a></p>`,
    '  </div>',
    '</div>',
  ].join('\n');
}

// ---------------------------------------------------------------- homepage doors

// Door order and the registry ids each one answers to. The registry and the home module are cached separately, so a
// page can briefly see a registry from before the /hk-movers/ to /movers/ rename; accept the old id and always link
// the canonical URL.
const DOORS = [
  { id: 'backtest' },
  { id: 'movers', legacy: ['hk-movers'] },
  { id: 'politician-tracker' },
  { id: 'news' },
];
const CANONICAL_HREF = { movers: '/movers/' };

function findDoor(reg, id, legacy = []) {
  const tool = [id, ...legacy].map((want) => reg.tools.find((t) => t.id === want)).find(Boolean);
  if (!tool) return null;
  return { ...tool, id, href: CANONICAL_HREF[id] || tool.href };
}

export function doorTools(reg, onMissing = () => {}) {
  return DOORS.map(({ id, legacy = [] }) => {
    const door = findDoor(reg, id, legacy);
    if (!door) onMissing(id);
    return door;
  }).filter(Boolean);
}

export function doorPhoto({ webp, jpg, src, img: imgHtml, title, sub, subClass = '' }) {
  const img = imgHtml
    ? imgHtml
    : webp
      ? `<picture><source srcset="${esc(webp)} 2x" type="image/webp"><img src="${esc(jpg)}" srcset="${esc(jpg)} 2x" alt="" width="56" height="70"></picture>`
      : src
        ? `<img src="${esc(src)}" alt="" width="56" height="70">`
        : '';
  return `<div class="door-photo" data-door-body>${img}<div><b>${esc(title)}</b><span class="${esc(subClass)}">${esc(sub)}</span></div></div>`;
}

/** The body of a door that needs no data: what the committed HTML carries and what the browser shows before (or
 * without) live data. The Politician Tracker and Morning Report doors may replace theirs in the browser. */
export function staticDoorBody(t) {
  if (t.id === 'backtest') {
    return doorPhoto({
      webp: '/assets/img/doors/backtest.webp',
      jpg: '/assets/img/doors/backtest.jpg',
      title: 'TD Sequential 9 / 13',
      sub: 'Sharpe · CAGR · Max DD',
    });
  }
  if (t.id === 'movers') {
    return doorPhoto({
      src: '/assets/img/doors/movers-heat.svg',
      title: 'HSI · 升跌榜 · 板塊熱力圖',
      sub: '約 5–6 分鐘更新快照',
    });
  }
  if (t.id === 'news') {
    const cap = newsDoorCaption(null);
    return doorPhoto({
      webp: '/assets/img/doors/news.webp',
      jpg: '/assets/img/doors/news.jpg',
      title: cap.title,
      sub: cap.sub,
    });
  }
  return `<p data-door-body>${esc(t.summary)}</p>`;
}

export function doorAnchor(t, body = staticDoorBody(t)) {
  const zh = t.id === 'movers' ? '港股異動' : t.zh;
  return `<a class="door" data-door="${esc(t.id)}" href="${esc(t.href)}">
        <span class="ey">${esc(t.category || '')}</span>
        <h2>${esc(t.title)}${zh ? `<span class="zh">${esc(zh)}</span>` : ''}</h2>
        ${body}
        <span class="go">Open →</span>
      </a>`;
}

export function doorsInner(reg) {
  return doorTools(reg).map((t) => doorAnchor(t)).join('\n      ');
}
