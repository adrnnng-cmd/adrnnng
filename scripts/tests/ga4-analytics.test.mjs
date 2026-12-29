import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { onRequest as serveMoversPage } from '../../functions/movers/_middleware.js';
import { injectAnalytics, onRequest } from '../../functions/_middleware.js';
import { liveDoc } from './movers-fixture.mjs';
import { KV_KEY } from '../../functions/movers/snapshot-html.js';

const read = (rel) => readFileSync(new URL(`../../${rel}`, import.meta.url), 'utf8');
const TAG = '<script type="module" src="/assets/js/analytics.js"></script>';
const BEACON = '<script type="module" src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon=\'{"token":"keep"}\'></script>';

// Node test runs do not ship the Workers HTMLRewriter. This polyfill implements
// the head/script hooks used by injectAnalytics so the same middleware path is
// exercised in `npm test`.
if (typeof globalThis.HTMLRewriter !== 'function') {
  globalThis.HTMLRewriter = class HTMLRewriter {
    constructor() {
      this.handlers = [];
    }
    on(selector, handlers) {
      this.handlers.push({ selector, handlers });
      return this;
    }
    async transform(response) {
      const html = await response.text();
      const rewritten = rewriteHtml(html, this.handlers);
      return new Response(rewritten, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
      });
    }
  };
}

function rewriteHtml(html, handlers) {
  const headHandler = handlers.find((h) => h.selector === 'head')?.handlers;
  if (!headHandler?.element) return html;
  return html.replace(/<head\b[^>]*>[\s\S]*?<\/head>/i, (block) => {
    const open = block.match(/^<head\b[^>]*>/i)[0];
    const inner = block.slice(open.length, block.length - '</head>'.length);
    const chunks = [];
    const el = {
      onEndTag(cb) {
        cb({
          before(content) {
            chunks.push(content);
          },
        });
      },
    };
    headHandler.element(el);
    return `${open}${inner}${chunks.join('')}</head>`;
  });
}

function htmlResponse(body, headers = {}) {
  return new Response(body, {
    status: 200,
    headers: { 'content-type': 'text/html; charset=utf-8', ...headers },
  });
}

function countTags(html) {
  return (html.match(/\/assets\/js\/analytics\.js/g) || []).length;
}

test('middleware injects analytics.js once into HTML head and leaves non-HTML alone', async () => {
  const page = `<!doctype html><html><head><title>News Chart</title></head><body>${BEACON}</body></html>`;
  const injected = await injectAnalytics(htmlResponse(page, { 'X-Robots-Tag': 'all' }));
  const html = await injected.text();
  assert.equal(injected.headers.get('content-type'), 'text/html; charset=utf-8');
  assert.equal(injected.headers.get('x-robots-tag'), 'all');
  assert.equal(countTags(html), 1);
  assert.match(html, /<head>[\s\S]*assets\/js\/analytics\.js[\s\S]*<\/head>/);
  assert.match(html, /static\.cloudflareinsights\.com\/beacon\.min\.js/);
  assert.equal(html.includes(BEACON), true);

  const json = new Response('{"ok":true}', { status: 200, headers: { 'content-type': 'application/json' } });
  const skipped = await injectAnalytics(json);
  assert.equal(skipped, json);
  assert.equal(await skipped.text(), '{"ok":true}');
});

test('middleware does not inject a second analytics tag when the page already has one', async () => {
  const page = `<!doctype html><html><head>${TAG}<title>x</title></head><body></body></html>`;
  const once = await injectAnalytics(htmlResponse(page));
  const html = await once.text();
  assert.equal(countTags(html), 1);

  const twice = await injectAnalytics(htmlResponse(html));
  assert.equal(countTags(await twice.text()), 1);
});

test('a /movers/-style rewritten HTML response still receives exactly one tag', async () => {
  const shell = read('movers/index.html');
  const env = {
    HK_MOVERS: {
      async get(key) {
        return key === KV_KEY ? JSON.stringify(liveDoc()) : null;
      },
    },
  };
  const rewritten = await serveMoversPage({
    request: new Request('https://news-chart.com/movers/'),
    env,
    next: async () => htmlResponse(shell),
  });
  assert.match(rewritten.headers.get('content-type'), /text\/html/);
  const injected = await onRequest({
    request: new Request('https://news-chart.com/movers/'),
    next: async () => rewritten,
  });
  const html = await injected.text();
  assert.equal(countTags(html), 1);
  assert.match(html, /<head>[\s\S]*\/assets\/js\/analytics\.js[\s\S]*<\/head>/);
  assert.match(html, /id="tab-hsi"/);
  assert.match(html, /id="hkm-refresh"/);
});

test('utm_* requests still 301 before any HTML injection', async () => {
  let called = false;
  const res = await onRequest({
    request: new Request('https://news-chart.com/news/20261223/?utm_source=chatgpt.com'),
    next() {
      called = true;
      return htmlResponse('<html><head></head><body>report</body></html>');
    },
  });
  assert.equal(called, false);
  assert.equal(res.status, 301);
  assert.equal(res.headers.get('location'), 'https://news-chart.com/news/20261223/');
  assert.equal(await res.text(), '');
});

test('function routes cover the public HTML pages that need the tag', () => {
  const routes = JSON.parse(read('_routes.json'));
  assert.deepEqual(routes.include, ['/*']);
  const excluded = routes.exclude;
  const covered = [
    '/',
    '/news/',
    '/news/20261223/',
    '/blog/',
    '/blog/hk-etf-high-dividend-guide/',
    '/movers/',
    '/backtest/',
    '/politician-tracker/',
    '/about/',
    '/contact/',
    '/thanks/',
    '/404.html',
  ];
  for (const path of covered) {
    const blocked = excluded.some((rule) => (rule.endsWith('/*') ? path.startsWith(rule.slice(0, -1)) : path === rule));
    assert.equal(blocked, false, path);
  }
  const middleware = read('functions/_middleware.js');
  assert.match(middleware, /HTMLRewriter/);
  assert.match(middleware, /\/assets\/js\/analytics\.js/);
  assert.doesNotMatch(read('_headers'), /Content-Security-Policy/i);
  assert.doesNotMatch(read('functions/movers/_middleware.js'), /analytics\.js/);
});

function matchesSimple(el, selector) {
  return selector.split(',').map((part) => part.trim()).filter(Boolean).some((part) => matchOne(el, part));
}

function matchOne(el, selector) {
  const bits = selector.split(/\s+/);
  if (bits.length === 1) return matchCompound(el, bits[0]);
  if (!matchCompound(el, bits[bits.length - 1])) return false;
  let node = el.parent;
  for (let i = bits.length - 2; i >= 0; i -= 1) {
    let found = false;
    while (node) {
      if (matchCompound(node, bits[i])) {
        found = true;
        node = node.parent;
        break;
      }
      node = node.parent;
    }
    if (!found) return false;
  }
  return true;
}

function matchCompound(el, compound) {
  if (!el || el.nodeType !== 1) return false;
  const tag = compound.match(/^[a-zA-Z][\w-]*/);
  if (tag && el.tagName.toLowerCase() !== tag[0].toLowerCase()) return false;
  const id = compound.match(/#([\w-]+)/);
  if (id && el.id !== id[1]) return false;
  for (const cls of compound.matchAll(/\.([\w-]+)/g)) {
    if (!el.classList.contains(cls[1])) return false;
  }
  for (const attr of compound.matchAll(/\[([\w-]+)(?:=["']?([^"'\]]+)["']?)?\]/g)) {
    const value = el.getAttribute(attr[1]);
    if (value == null) return false;
    if (attr[2] != null && value !== attr[2]) return false;
  }
  return true;
}

class FakeClassList {
  constructor(el) {
    this.el = el;
  }
  contains(name) {
    return (this.el.getAttribute('class') || '').split(/\s+/).includes(name);
  }
}

class FakeElement {
  constructor(tag, attrs = {}, parent = null) {
    this.nodeType = 1;
    this.tagName = tag.toUpperCase();
    this.attrs = { ...attrs };
    this.parent = parent;
    this.children = [];
    this.classList = new FakeClassList(this);
    this.listeners = [];
  }
  get id() {
    return this.attrs.id || '';
  }
  get className() {
    return this.attrs.class || '';
  }
  get action() {
    return this.attrs.action || '';
  }
  getAttribute(name) {
    return Object.prototype.hasOwnProperty.call(this.attrs, name) ? this.attrs[name] : null;
  }
  closest(selector) {
    let node = this;
    while (node) {
      if (matchesSimple(node, selector)) return node;
      node = node.parent;
    }
    return null;
  }
  appendChild(child) {
    child.parent = this;
    this.children.push(child);
    return child;
  }
  addEventListener(type, fn) {
    this.listeners.push({ type, fn });
  }
  removeEventListener(type, fn) {
    this.listeners = this.listeners.filter((item) => !(item.type === type && item.fn === fn));
  }
}

function createEnv({ hostname, pathname, href }) {
  const html = new FakeElement('html');
  const head = new FakeElement('head', {}, html);
  const body = new FakeElement('body', {}, html);
  html.appendChild(head);
  html.appendChild(body);
  const listeners = { click: [], submit: [], change: [], scroll: [] };
  const timers = [];
  const document = {
    documentElement: { scrollHeight: 2000 },
    visibilityState: 'visible',
    head,
    body,
    createElement(tag) {
      return new FakeElement(tag);
    },
    addEventListener(type, fn) {
      (listeners[type] ||= []).push(fn);
    },
  };
  const window = {
    innerHeight: 800,
    scrollY: 0,
    dataLayer: undefined,
    gtag: undefined,
    addEventListener(type, fn) {
      (listeners[type] ||= []).push(fn);
    },
    removeEventListener(type, fn) {
      listeners[type] = (listeners[type] || []).filter((item) => item !== fn);
    },
    setInterval(fn) {
      const id = timers.length + 1;
      timers.push({ id, fn });
      return id;
    },
    clearInterval(id) {
      const idx = timers.findIndex((item) => item.id === id);
      if (idx >= 0) timers.splice(idx, 1);
    },
  };
  const location = { hostname, pathname, href: href || `https://${hostname}${pathname}` };
  const env = {
    location,
    document,
    window,
    dataLayer: undefined,
    engageMs: 60000,
    tickMs: 1000,
    timers,
    listeners,
    dispatch(type, target) {
      const event = { type, target };
      for (const fn of listeners[type] || []) fn(event);
    },
    tick(times = 1) {
      for (let i = 0; i < times; i += 1) {
        for (const timer of [...timers]) timer.fn();
      }
    },
  };
  window.document = document;
  window.location = location;
  return env;
}

async function loadAnalytics(env) {
  const mod = await import(`../../assets/js/analytics.js?case=${Math.random()}`);
  const started = mod.startAnalytics(env);
  return { mod, started };
}

function gtagEvents(env) {
  return (env.dataLayer || [])
    .filter((entry) => entry[0] === 'event')
    .map((entry) => ({ name: entry[1], params: entry[2] || {} }));
}

test('analytics.js loads gtag only on news-chart.com and disables ads signals', async () => {
  const prod = createEnv({ hostname: 'news-chart.com', pathname: '/' });
  const { started } = await loadAnalytics(prod);
  assert.equal(started, true);
  assert.equal(prod.document.head.children.length, 1);
  assert.equal(prod.document.head.children[0].src, 'https://www.googletagmanager.com/gtag/js?id=G-V1NXM6VH92');
  assert.equal(prod.document.head.children[0].async, true);
  const config = [...prod.dataLayer].find((entry) => entry[0] === 'config');
  assert.equal(config[1], 'G-V1NXM6VH92');
  assert.equal(config[2].allow_google_signals, false);
  assert.equal(config[2].allow_ad_personalization_signals, false);

  for (const hostname of ['localhost', 'adrnnng.pages.dev', 'preview-123.adrnnng.pages.dev', 'www.news-chart.com']) {
    const env = createEnv({ hostname, pathname: '/' });
    const result = await loadAnalytics(env);
    assert.equal(result.started, false, hostname);
    assert.equal(env.document.head.children.length, 0, hostname);
    assert.equal(env.dataLayer, undefined, hostname);
  }
});

test('analytics.js wires outbound, morning-report, and tool events without personal data', async () => {
  const env = createEnv({
    hostname: 'news-chart.com',
    pathname: '/news/20261223/',
    href: 'https://news-chart.com/news/20261223/',
  });
  await loadAnalytics(env);

  const newsletter = new FakeElement('a', { href: 'https://buttondown.com/news-chart', class: 'pv-strip' }, env.document.body);
  env.dispatch('click', newsletter);
  const youtube = new FakeElement('a', { href: 'https://www.youtube.com/@news-chart' }, env.document.body);
  env.dispatch('click', youtube);
  const substack = new FakeElement('a', { href: 'https://newschart.substack.com/' }, env.document.body);
  env.dispatch('click', substack);
  const guide = new FakeElement('a', { href: '/blog/hk-etf-high-dividend-guide/' }, env.document.body);
  env.dispatch('click', guide);

  const form = new FakeElement('form', {
    action: 'https://buttondown.com/api/emails/embed-subscribe/news-chart',
    class: 'embeddable-buttondown-form',
  }, env.document.body);
  env.dispatch('submit', form);

  env.window.scrollY = 700;
  env.dispatch('scroll');
  env.tick(60);

  const names = gtagEvents(env).map((event) => event.name);
  assert.deepEqual(names, [
    'newsletter_click',
    'youtube_click',
    'substack_click',
    'blog_guide_click',
    'newsletter_submit',
    'morning_report_read',
  ]);
  const readEvent = gtagEvents(env).find((event) => event.name === 'morning_report_read');
  assert.equal(readEvent.params.read_trigger, 'scroll_50');
  assert.equal(readEvent.params.edition, '20261223');
  const submit = gtagEvents(env).find((event) => event.name === 'newsletter_submit');
  assert.equal(submit.params.form_class, 'embeddable-buttondown-form');
  for (const event of gtagEvents(env)) {
    assert.equal('email' in event.params, false);
    assert.equal('name' in event.params, false);
    assert.doesNotMatch(JSON.stringify(event.params), /mailto:/i);
  }
});

test('morning_report_read also fires after 60s visible when the reader does not scroll', async () => {
  const env = createEnv({
    hostname: 'news-chart.com',
    pathname: '/news/20261223/',
    href: 'https://news-chart.com/news/20261223/',
  });
  env.engageMs = 3000;
  env.tickMs = 1000;
  await loadAnalytics(env);
  env.tick(3);
  const events = gtagEvents(env).filter((event) => event.name === 'morning_report_read');
  assert.equal(events.length, 1);
  assert.equal(events[0].params.read_trigger, 'engaged_60s');
});

test('tool_interact selectors match the live control markup and fire once per control', async () => {
  const movers = read('movers/index.html');
  const backtest = read('backtest/index.html');
  const tracker = read('politician-tracker/index.html');
  assert.match(movers, /id="tab-hsi"/);
  assert.match(movers, /id="tab-hk"/);
  assert.match(movers, /id="tab-hstech"/);
  assert.match(movers, /id="hkm-refresh"/);
  assert.doesNotMatch(backtest, /id="run"/);
  assert.match(backtest, /id="mode"/);
  assert.match(backtest, /id="symbol"/);
  assert.match(backtest, /id="strategy"/);
  assert.match(backtest, /id="share"/);
  assert.match(tracker, /id="pol"/);
  assert.match(tracker, /id="sort"/);
  assert.match(tracker, /id="buys"/);
  assert.match(tracker, /button class="chip"|class="chip"/);
  assert.match(tracker, /id="more"/);

  const moversEnv = createEnv({ hostname: 'news-chart.com', pathname: '/movers/', href: 'https://news-chart.com/movers/' });
  await loadAnalytics(moversEnv);
  const tab = new FakeElement('button', { id: 'tab-hk', role: 'tab', 'data-view': 'hk' }, moversEnv.document.body);
  moversEnv.dispatch('click', tab);
  moversEnv.dispatch('click', tab);
  const refresh = new FakeElement('button', { id: 'hkm-refresh' }, moversEnv.document.body);
  moversEnv.dispatch('click', refresh);
  assert.deepEqual(gtagEvents(moversEnv).map((event) => event.params.tool_action), ['tab-hk', 'hkm-refresh']);

  const backtestEnv = createEnv({ hostname: 'news-chart.com', pathname: '/backtest/', href: 'https://news-chart.com/backtest/' });
  await loadAnalytics(backtestEnv);
  const mode = new FakeElement('div', { id: 'mode', class: 'seg mode' }, backtestEnv.document.body);
  const daily = new FakeElement('button', { 'data-v': 'daily' }, mode);
  mode.appendChild(daily);
  const symbol = new FakeElement('select', { id: 'symbol' }, backtestEnv.document.body);
  const share = new FakeElement('button', { id: 'share' }, backtestEnv.document.body);
  backtestEnv.dispatch('click', daily);
  backtestEnv.dispatch('change', symbol);
  backtestEnv.dispatch('click', share);
  backtestEnv.dispatch('click', share);
  assert.deepEqual(gtagEvents(backtestEnv).map((event) => event.params.tool_action), ['mode:daily', 'symbol', 'share']);

  const trackerEnv = createEnv({
    hostname: 'news-chart.com',
    pathname: '/politician-tracker/',
    href: 'https://news-chart.com/politician-tracker/',
  });
  await loadAnalytics(trackerEnv);
  const who = new FakeElement('div', { 'data-group': 'who' }, trackerEnv.document.body);
  const allWho = new FakeElement('button', { 'data-v': 'all' }, who);
  who.appendChild(allWho);
  const days = new FakeElement('div', { 'data-group': 'days' }, trackerEnv.document.body);
  const allDays = new FakeElement('button', { 'data-v': 'all' }, days);
  days.appendChild(allDays);
  const chip = new FakeElement('button', { class: 'chip', 'data-pick': 'MSFT US' }, trackerEnv.document.body);
  trackerEnv.dispatch('click', allWho);
  trackerEnv.dispatch('click', allDays);
  trackerEnv.dispatch('click', chip);
  assert.deepEqual(gtagEvents(trackerEnv).map((event) => event.params.tool_action), ['who:all', 'days:all', 'pick:MSFT US']);
});

test('analytics source stays on the production host and never records personal fields', () => {
  const src = read('assets/js/analytics.js');
  assert.match(src, /G-V1NXM6VH92/);
  assert.match(src, /hostname === PROD_HOST/);
  assert.match(src, /allow_google_signals: false/);
  assert.match(src, /allow_ad_personalization_signals: false/);
  assert.match(src, /newsletter_submit/);
  assert.doesNotMatch(src, /mailto:|Futu|Yahoo|ADRRR/i);
  assert.doesNotMatch(src, /params\.[a-z_]*email/i);
});
