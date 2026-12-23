// News Chart GA4 loader and lightweight events.
// Measurement ID G-V1NXM6VH92 is the confirmed Web Stream for property News Chart.
// Only the production apex loads gtag. Preview hosts (*.pages.dev) and localhost stay dark.

export const GA_ID = 'G-V1NXM6VH92';
export const PROD_HOST = 'news-chart.com';

export const TOOL_SELECTORS = {
  movers: '[role="tab"][data-view], #tab-hsi, #tab-hk, #tab-hstech, #hkm-refresh',
  // PR #72 removed #run. Daily/lab mode, symbol, strategy, share, and the other
  // live controls below are the current /backtest/ widgets.
  backtest: '#mode button, #symbol, #strategy, #share, #settings-toggle, #timeframe button, #recipe, #session-mode button, #presets button, #year, #from, #to, #robust-run, #provider',
  politician_tracker: '#pol, #sort, #buys, button[data-v], button.chip, #more',
};

export function isProdHost(hostname) {
  return hostname === PROD_HOST;
}

export function pageTypeFromPath(path) {
  if (/^\/news\/\d{8}\/?$/.test(path)) return 'morning_report';
  if (/^\/news\/?$/.test(path)) return 'news_archive';
  if (/^\/blog\/.+/.test(path)) return 'blog_post';
  if (/^\/blog\/?$/.test(path)) return 'blog_index';
  if (/^\/movers\/?$/.test(path)) return 'movers';
  if (/^\/backtest\/?$/.test(path)) return 'backtest';
  if (/^\/politician-tracker\/?$/.test(path)) return 'politician_tracker';
  if (path === '/') return 'home';
  return 'other';
}

function send(gtag, name, params) {
  try {
    gtag('event', name, params || {});
  } catch {
    /* analytics must never break the page */
  }
}

function hostOf(url) {
  return url.hostname.replace(/^www\./, '');
}

function controlAction(el) {
  if (el.id) return el.id;
  const view = el.getAttribute('data-view');
  if (view) return view;
  const pick = el.getAttribute('data-pick');
  if (pick) return `pick:${pick}`;
  const value = el.getAttribute('data-v');
  if (value) {
    const group = el.closest('[data-group], [role="group"], .seg, .mode');
    const groupId = group && (group.id || group.getAttribute('data-group') || group.getAttribute('aria-label'));
    return groupId ? `${groupId}:${value}` : value;
  }
  const cls = typeof el.className === 'string' ? el.className.trim().split(/\s+/)[0] : '';
  return cls || 'control';
}

export function initEvents(gtag, env = globalThis) {
  const doc = env.document;
  const loc = env.location;
  const win = env.window || env;
  const path = loc.pathname;
  const pageType = pageTypeFromPath(path);

  doc.addEventListener('click', (e) => {
    const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    let url;
    try {
      url = new URL(a.getAttribute('href'), loc.href);
    } catch {
      return;
    }
    const host = hostOf(url);
    const base = { link_url: url.href, page_type: pageType };
    if (host === 'buttondown.com' || host.endsWith('.buttondown.com') || host.endsWith('buttondown.email')) {
      send(gtag, 'newsletter_click', { ...base, link_location: a.classList.contains('pv-strip') ? 'strip' : 'link' });
    } else if (host === 'youtube.com' || host === 'youtu.be') {
      send(gtag, 'youtube_click', base);
    } else if (host === 'substack.com' || host.endsWith('.substack.com')) {
      send(gtag, 'substack_click', base);
    } else if (
      pageType === 'morning_report' &&
      url.hostname === loc.hostname &&
      /^\/blog\/[^/]+\/?$/.test(url.pathname)
    ) {
      send(gtag, 'blog_guide_click', { ...base, guide_slug: url.pathname.split('/')[2] || '' });
    }
  }, true);

  // Optional conversion signal. Form submit is not a confirmed subscription, and
  // the payload never includes personal fields.
  doc.addEventListener('submit', (e) => {
    const form = e.target;
    if (form && form.action && /buttondown\./.test(form.action)) {
      send(gtag, 'newsletter_submit', { page_type: pageType, form_class: form.className || '' });
    }
  }, true);

  if (pageType === 'morning_report') {
    let fired = false;
    const fire = (reason) => {
      if (fired) return;
      fired = true;
      send(gtag, 'morning_report_read', { read_trigger: reason, edition: (path.match(/\d{8}/) || [''])[0] });
      win.removeEventListener('scroll', onScroll);
    };
    const onScroll = () => {
      const root = doc.documentElement;
      const max = root.scrollHeight - win.innerHeight;
      if (max > 0 && (win.scrollY / max) >= 0.5) fire('scroll_50');
    };
    win.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    const engageMs = env.engageMs ?? 60000;
    const tickMs = env.tickMs ?? 1000;
    let visibleMs = 0;
    const timer = win.setInterval(() => {
      if (doc.visibilityState === 'visible') visibleMs += tickMs;
      if (visibleMs >= engageMs) fire('engaged_60s');
      if (fired) win.clearInterval(timer);
    }, tickMs);
  }

  const sel = TOOL_SELECTORS[pageType];
  if (sel) {
    const seen = new Set();
    const handler = (e) => {
      const el = e.target && e.target.closest ? e.target.closest(sel) : null;
      if (!el) return;
      const action = String(controlAction(el)).slice(0, 60);
      const key = `${pageType}:${action}`;
      if (seen.has(key)) return;
      seen.add(key);
      send(gtag, 'tool_interact', { tool_name: pageType, tool_action: action });
    };
    doc.addEventListener('click', handler, true);
    doc.addEventListener('change', handler, true);
  }
}

export function startAnalytics(env = globalThis) {
  const loc = env.location;
  const doc = env.document;
  if (!loc || !doc || !isProdHost(loc.hostname)) return false;
  if (env.__newsChartAnalyticsStarted) return false;
  env.__newsChartAnalyticsStarted = true;

  env.dataLayer = env.dataLayer || [];
  function gtag() {
    env.dataLayer.push(arguments);
  }
  env.gtag = gtag;
  gtag('js', new Date());
  gtag('config', GA_ID, {
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });

  const script = doc.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  doc.head.appendChild(script);

  initEvents(gtag, env);
  return true;
}

if (typeof location !== 'undefined' && typeof document !== 'undefined') {
  startAnalytics(globalThis);
}
