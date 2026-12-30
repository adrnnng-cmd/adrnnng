# adrnnng

Public site: **https://news-chart.com**. Cloudflare Pages project: `adrnnng` (not `adrnnng-bot-office`).

Adrian Ng's trading and investing site. It is plain static files with **no build step**: the repo
root is the site root, and whatever is committed is what Cloudflare Pages (project `adrnnng`)
serves. Data that needs refreshing is fetched by scheduled GitHub Actions and committed as
static JSON/CSV.

| Path | What | Published by |
| --- | --- | --- |
| `/` | Landing page (`index.html`, `assets/js/home.js`) | this repo |
| `/backtest/` | Backtest tool | this repo; prices refreshed by `backtest-prices.yml` |
| `/politician-tracker/` | Politician Tracker | this repo; page rebuilt by `politician-tracker.yml` |
| `/movers/` | Movers 港股異動與板塊熱力圖 (the old `/hk-movers/` redirects here) | this repo; data from the local collector `scripts/hk_movers_sync.py` via KV |
| `/news/` | Morning Report | **News Analyst agent** (direct Wrangler upload, ~08:15 HKT). Not in this repo. |

## Layout

```
index.html                     landing page
robots.txt                     crawlers allowed; /api/ disallowed; sitemap pointer
llms.txt                       section guide for AI crawlers
sitemap.xml                    sitemap index (regenerated for the upload)
_headers                       cache rules; X-Robots-Tag noindex on /api/* and browser JSON
assets/
  tools.json                   TOOL REGISTRY: drives the header nav, footer and landing cards
  css/theme.css                design system (tokens + components) shared by every tool
  css/footer.css               shared footer, self-contained so pages without theme.css can load it
  css/home.css, js/home.js     landing page only
  css/about.css, js/about.js   /about/ (About and Contact) only
  js/site.js                   shared header/nav/footer, rendered from tools.json
  img/, vendor/                favicon; TradingView Lightweight Charts (Apache-2.0)
<tool>/                        one folder per tool, served at /<tool>/
  index.html                   page (includes theme.css + site.js)
  app.js, style.css            tool code and styles
  data/                        the tool's static data, if any
backtest/
  engine/                      bars, indicators, execution loop, metrics (pure ES modules)
  strategies/                  strategy plug-ins + registry
  providers/                   price-data plug-ins + registry
  data/prices/                 daily CSVs + manifest.json (written by the scheduled fetch)
  tests/                       node --test unit tests; tests/reference = independent Python cross-check
politician-tracker/            built page + data.json + img/ (committed by its workflow)
.github/<tool>/                data builders run by Actions (Python stdlib, no pip installs)
.github/workflows/             scheduled refreshes, publish ping, site check
scripts/                       check-site, sitemap, IndexNow ping, new-tool scaffolder, assemble-deploy
_headers                       Cloudflare Pages cache headers
```

Conventions: a tool's URL is its folder name; its data lives inside its folder; anything that
builds that data lives in `.github/<tool>/` and is run by `.github/workflows/<tool>*.yml`, which
only ever stages the tool's own folder. Pages use the shared chrome unless they have a
deliberate house style (the Politician Tracker keeps its newspaper look but reads its nav links
from `tools.json`).

## Run locally

```bash
npm run serve        # http://127.0.0.1:8788  (any static server works; no install needed)
npm test             # engine unit tests, price-fetcher tests, politician-tracker photo tests, HK Movers tests
npm run verify:backtest   # engine vs an independent Python implementation on real SPY data
npm run check        # registry, page wiring, local links/imports, reserved paths, price manifest
```

The landing ships a static cover in `index.html` (kicker, H1, dek, stories, and a link to the
edition) so a no-JS fetch still shows the morning report. `assets/js/home.js` still replaces
that cover from `/news/` or `/assets/news-preview.json` when JavaScript runs. The page also
asks for `/news/latest.json` when it loads, for the lead photo. That file is published with the
Morning Report and is not part of this repo. To preview the lead photo, copy the sample over
that path and do not commit it (`npm run check` fails while `news/` exists):

```bash
mkdir -p news && cp scripts/preview/latest.json news/latest.json
```

Remove `news/` before `npm run check`. A missing file, or `"image_url": null`, leaves the SPY chart cover.
The page displays `image_url` only. Production publishes that as a WebP under `/news/img/YYYYMMDD/`.
Extra keys, including `image_url_original`, are ignored. The sample's `image_url` is a Commons
photo so the preview loads without a `news/` tree.

Node ≥ 20 and Python ≥ 3.10. There are no dependencies to install. CI (`site-check.yml`) runs the
same three commands on every PR and push.

## Add a new tool

```bash
npm run new-tool -- options-flow "Options Flow" --zh "期權資金流" --category Flow \
  --summary "Unusual options activity on the Watchlist."
```

This creates `options-flow/{index.html,app.js,style.css}` from `scripts/templates/tool/` and adds
an entry to `assets/tools.json`. The header nav and footer on that new page still come from `site.js`.
`new-tool` also runs `scripts/static-chrome.mjs`, so the new section is a real `<a href>` in the committed
footers and, when it is one of the four cover doors, in the homepage cards. Run
`node scripts/build-blog.mjs` as well to add it to the blog footers (see "Static header, footer and homepage links" below). Then:

1. Build the tool in `options-flow/app.js`. Use the components in `assets/css/theme.css`
   (`panel`, `field`, `select`, `input`, `seg`, `check`, `table`, `badge`, `btn`, `notice`) and
   tokens (`var(--surface)`, `var(--accent)`, `var(--up)`, `var(--down)`, `var(--font-mono)`).
2. If it needs fresh data, add a builder in `.github/options-flow/` and a workflow modelled on
   `backtest-prices.yml` that writes into `options-flow/data/`, stages only that folder, and calls
   `notify-host.yml`.
3. Edit its registry entry: `status` (`beta` → `new` → `live`), `summary`, `highlights`,
   `icon` (`backtest`, `capitol`, `news`, `scanner`, `greeks`, `tool`), `accent`, `nav`.
4. `npm run check`, commit, push.

Registry fields: `id` (kebab-case, = folder), `title`, `zh`, `href` (`/id/`, or `null` for a
"soon" card), `status` (`live | new | beta | soon`), `category`, `summary`, `highlights[]`, `icon`,
`accent`, `nav` (show in header), `owner` (`repo` or `news-analyst`), `chrome` (`shared` = must
include `theme.css` + `site.js`, checked by `npm run check`; `own` = page has its own design).

### Static header, footer and homepage links

The homepage header, the homepage footer and the four homepage cards (`/backtest/`, `/movers/`,
`/politician-tracker/`, `/news/`) are real links in `index.html`, not something `site.js` or `home.js`
has to draw first. View-source of the homepage, a crawler without JavaScript and a visitor with scripting
off all find them, and they work as plain navigation.

`/`, `/movers/`, `/about/`, `/backtest/`, `/politician-tracker/`, and `/blog/` share one top menu, from
`headerInner()` in `assets/js/chrome-html.js` (`TOP_NAV`). The logo is `/assets/brand/news-chart-white.svg`,
`href="/"`, `aria-label="News Chart home"`, same tab. The menu is plain text links, in order: 晨報 `/news/`,
港股異動 `/movers/`, 政治人物持股動向 `/politician-tracker/`, 策略回測 `/backtest/`, Blog `/blog/`. The current section gets
`aria-current="page"` (`/blog/` and `/blog/*` mark Blog). There is no `class="box"` and the homepage does not hide items. At `max-width: 760px`,
`.nav-toggle` shows and `.mast-r` stays hidden until the header has `data-open="true"`; `site.js` toggles
that attribute and `aria-expanded`. `/news/` is owned by News Analyst and should emit this same header.

The footer is one block on every page, from `footerInner()` in `assets/js/chrome-html.js`, styled by
`assets/css/footer.css`: the wordmark and tagline, 欄目 (the top-menu sections, any other live registry tool,
投資指南 `/blog/`, 關於與聯絡 `/about/`), 官方頻道 (`PUBLIC_LINKS`: 電子報, Substack, YouTube, Instagram, Facebook,
Threads, each with an inline SVG icon), then the disclaimer and one 關於與聯絡 link. The top menu still
labels `/blog/` as Blog. `footer.css` does not depend on `theme.css`, so any page can load it.

`/about/` is About and Contact in one page. Its contact section is `/about/#contact`, and `/contact` and
`/contact/` redirect there. The channel grid on it comes from `PUBLIC_LINKS` too.

`/thanks/`, `404.html` and the tool template keep empty header and footer shells that `site.js` fills in the
browser. `/`, `/about/`, `/movers/`, `/backtest/`, `/politician-tracker/` and `/blog/` commit both.

- Section links come from `TOP_NAV` and `assets/tools.json`. `assets/js/chrome-html.js` turns them into markup
  with pure string functions. The browser (`site.js`, `home.js`) and the Node generators use the same functions.
- `node scripts/static-chrome.mjs` writes the header, footer and `<nav id="tools">` in `index.html`, the footer in
  `about/`, `movers/`, `backtest/` and `politician-tracker/`, the channel grid in `about/`, and
  `.github/politician-tracker/tracker/footer.html`. `--check` exits 1 when any of them is stale; `npm run check`
  runs it. After editing `assets/tools.json` or `chrome-html.js`, run `npm run static-chrome`,
  `node scripts/build-blog.mjs` and `node scripts/home-assets.mjs`, and commit the result.
- JavaScript is a progressive enhancement on the homepage. When the header links match `TOP_NAV`, the
  scripts keep the anchors and only add the date and the data-dependent card bodies (Politician Tracker
  filing, Morning Report caption). The Menu button is already in the header. If the HTML and the menu
  disagree, or the HTML is an old copy with empty regions, they rebuild the header from `TOP_NAV` and the
  footer from `footerInner()`.
- `scripts/home-preview.mjs`, `seo-meta.mjs`, `news-feed.mjs` and `build-sitemap.mjs` (assemble time)
  do not touch these regions; `scripts/tests/static-links.test.mjs` runs them on a copy to prove it.
- On a phone with scripting off the header nav is collapsed by the stylesheet (its Menu button needs
  JavaScript); the homepage cards and the homepage footer carry the same links.

**News Analyst and Politician Tracker:**

- `/news/` and `/news/YYYYMMDD/` stay with the News Analyst. This repo does not apply their generator patch
  and does not rebuild dated editions. To match the shared footer, their generator can link
  `/assets/css/footer.css` and paste the `<footer>` from `.github/politician-tracker/tracker/footer.html`,
  without importing `site.js` or `chrome-html.js`. Editions
  already published stay byte-identical.
- `politician-tracker/index.html` keeps its own page styles. Its header is the shared mast (`data-site-header`,
  the same logo and five links, `site.js` for the Menu button). The page does not load `theme.css`; the mast
  rules are copied into the tracker stylesheet and the footer comes from `/assets/css/footer.css`. `render.py`
  reads the shared footer from `tracker/footer.html`, which `static-chrome.mjs` writes. The
  `data.json` link stays in a `p.data-feed` above that footer, outside it, so `site.js` can keep the shared
  footer anchors. The tracker renderer writes that same header, feed link, and footer.

## Backtest

`/backtest/` has two modes on one page. Daily research runs in the browser. The HSI Strategy Lab reads
stored scores. Page copy is Traditional Chinese, with key terms paired in English. The code is split so
that strategies, composition, and data sources stay separate:

```
providers/*       →  bars. Daily equities, or HSI futures when the public packs are published
composition/*     →  HTF confirm, entry, exit, session → one target[]
strategies/*      →  signal plug-ins (direction only; they do not call each other)
engine/backtest.js → fills at next open, costs or index points, equity, trades
engine/metrics.js → CAGR, Sharpe, Sortino, max drawdown, win rate, profit factor, …
engine/analytics.js → distribution, VaR/ES, rolling Sharpe, drawdown episodes
ui/state.js       → page state ⇄ URL (no DOM)
ui/report.js      → one shape for an engine run and a stored run
ui/views.js, ui/exports.js → HTML/SVG strings, CSV/JSON
charts.js / app.js → the one /backtest/ page
```

`/hsi-lab/` redirects to `/backtest/` with the Fast Response recipe selected. There is not a second UI.

HSI futures ATR SuperTrend on 1m, 5m, 30m, and 1h does not run the minute tape in the browser.
1m, 5m, 30m, and 1h look up a stored score. 1h is stored as 60 minutes. `composition/matrix.js` lists what the packs
hold. Controls outside it are locked, and an old link that asks for one is moved to the nearest stored
combination with a notice. A new exit timeframe or ATR in the packs has to be added there to unlock it.
Pages Functions in `functions/backtest/data/hsi/`
read the objects from the existing `HSI_BARS` KV binding. The year packs and the result bundles stay
out of git. A missing result says it is not computed yet. A missing daily file says the bars are not
on the site yet.

| Name | Where it is set | What it points at |
| --- | --- | --- |
| `HSI_BARS` | Pages project binding, namespace `f6577e29d4b249dea5a81b4f00443082` | KV keys `v1/1m/…` and `v1/results/…` |
| `HSI_BARS_URL` | Worker or pack environment | Public base URL for that prefix |
| `HSI_BARS_BASE` | `window.__HSI_BARS_BASE` or `<meta name="hsi-bars-base">` | Same base, read in the browser |
| bar paths | `/backtest/data/hsi/` | `v1/1m/manifest-v2.json`, `v1/1m/YYYY.bin` (`v1/1m/2026v2.bin` for 2026), optional `v1/1d/HSImain.csv` |
| result paths | `/backtest/data/hsi/` | `v1/results/{1\|5\|30\|60}m-{10\|11\|12\|13\|14}/all.json.gz` |

`_routes.json` includes `/*` so `functions/_middleware.js` can 301 `utm_*` and other click ids on `news-chart.com` to the same path. `/latest`, `/backtesting`, `/hsi-lab`, the `/hk-movers` page aliases, and `/contact` stay excluded, so `_redirects` still owns them. A request with no tracking parameters calls `next()`, and the static page or the HSI Function answers as before.
Minute objects are `v1/1m/YYYY.bin` (magic `HSI1`). 2026 is `v1/1m/2026v2.bin`, and the catalog is `v1/1m/manifest-v2.json`. The old names still resolve to those keys; `v1/1m/2026.bin` and `v1/1m/manifest.json` are frozen and are not read. After this ships, purge `/backtest/data/hsi/v1/1m/2026.bin` and `/backtest/data/hsi/v1/1m/manifest.json` so a cached copy of the old pack (year bins use `Cache-Control: max-age=86400`) is not kept for a day. The v2 URLs are new, so they are not in that cache. Every equity and index on the page has daily bars
in the site files. HSI futures daily, weekly, and monthly use `v1/1d/HSImain.csv` when that file is
published. 1m, 5m, 30m, and 1h stay disabled for every other ticker, and choosing them locks the
security to HSI futures. There is no 15-minute choice. The page never names a data vendor.

### Stored HSI SuperTrend results

The page requests one key and slices it. Fast Response is entry 5-minute, ATR 10, exit 5-minute,
clock 09:30, re-enter:

- Key and public path: `v1/results/5m-10/all.json.gz`
- Combo inside the bundle: `5:10:clock:09:30:reenter`

Key shape: `v1/results/{entryTf}m-{entryAtr}/all.json.gz` with `entryTf` of `1`, `5`, `30`, or `60`
(`1h` is `60`) and `entryAtr` of 10, 11, 12, 13, or 14. The body is gzip (magic `1f 8b`) of an HSID v1 daily bundle,
the same bytes `encodeBundle()` in `backtest/providers/hsi-results.js` writes. The name ends in
`.json.gz`; the payload is not JSON. A year file `v1/results/{entryTf}m-{entryAtr}/{year}.json.gz`
is served if it is uploaded. The page reads the `all` bundle.

Combo shape: `{exitTf}:{exitAtr}:{entryRule}:{clock}:{exitRule}`.

- `exitTf` is `1`, `5`, `30`, or `60` (`1h` is `60`). `exitAtr` is 10–14, and equals `entryAtr` when the timeframes match.
- `entryRule` is `flip`, `clock`, or `firstFlip`. `clock` is `-` for `flip`, otherwise `09:15` or `09:30`.
- `exitRule` is `flat`, `reenter`, or `reverse`.

Factor 2.5, EMA smoothing 2, the 09:15–16:30 Hong Kong session, flatten at the session close, and
no separate daily confirm are fixed. They are not in the key. `year=all`, a single year, custom
dates, and the round-trip point cost are applied when the page reads. Custom dates and the
Range presets slice that same `all` bundle. A combo outside that grid does not run the tape.

The pack's own first and last session are the as-of dates: presets count back from its last session, a
year stops there, and a range with no stored session is refused. The page also reads the `to` stamps in
`manifest-v2.json` and warns when the minute tape ends later than the scores.

The pack holds daily sums only, so the page never lists individual trades, a long/short split, or buy &
hold for it. After a point cost, the win rate counts gross winners and is an upper bound, and the profit
factor spreads the cost evenly over the day's trades and is approximate. Without an overlay the top chart
is the daily net points. With one, it is the stored price sample and scrolls on its own.

The SuperTrend line and Buy/Sell labels are not in that score. They are one extra object per combo,
`v1/results/{entryTf}m-{entryAtr}/ov/{exitTf}-{exitAtr}-{entryRule}-{clock}-{exitRule}.json.gz`.
That drawing is still named only for entry and exit timeframes `1` and `5`. A missing line leaves the score on the chart.
`clock` is `na` for a flip, otherwise `0915` or `0930`. Fast Response is
`v1/results/5m-10/ov/5-10-clock-0930-reenter.json.gz`. The body is gzip of the bytes
`encodeOverlay()` in `backtest/providers/hsi-overlay.js` writes. Sample the session line and price
at direction changes and at least every 15 minutes. Keep at most 60,000 line points and 8,000
markers. A missing overlay leaves the score on the chart. The page does not rebuild it from the
minute tape. The price-chart SuperTrend checkbox shows or hides the line and the labels.

Phase 1 HSI score is index points for one unit (price movement). Basis-point commission is not applied.
The optional cost field subtracts a flat number of points per closed trade. Until that field is edited it is 8 points on a 1-minute exit and 6 on any other.

### Execution model and metric definitions

- A strategy returns `target[i] ∈ {1, 0, -1, null}`: the position wanted after bar *i* closes
  (`null` = keep). The engine fills it at bar *i+1*'s **open**. No look-ahead (tested for every
  strategy by running it on truncated histories).
- Each entry invests 100% of equity in fractional units. Commission and slippage are in basis
  points per side. Shorts only when 容許沽空 is on; otherwise `-1` means flat. Optional short borrow
  (default 0) is charged per calendar day on the previous close.
- Ruin is absorbing. When a short has lost the whole account at an open or a close, equity is set to 0,
  the trade ends as `ruin`, and the run stops trading. Later bars count as zero returns.
- Optional stop loss / take profit / max bars are checked on the close and exit next open; the
  same side is not re-entered until the strategy's target changes.
- Indicators warm up on history before the start date. Buy & hold buys the first bar's close
  with the same costs. A position open on the last bar is marked to market and excluded from
  trade statistics.
- **CAGR** = (end/start)^(1/years) − 1 with years = days/365.25. **Sharpe** (daily research) = mean(r − rf) /
  stdev(r) × √N, **Sortino** = mean(r − rf) / √mean(min(0, r − rf)²) × √N, where r are bar
  returns of the equity curve and N = bars per year measured from the data (≈252 stocks, ≈365
  crypto, 52 weekly, 12 monthly). **Max drawdown** = min(equity / running peak − 1). **Calmar** =
  CAGR / |max DD|. **Win rate** = closed trades with P&L > 0 after costs / closed trades.
  **Profit factor** = gross profit / gross loss. Also: volatility, longest drawdown, exposure,
  average/best/worst trade, average bars held, beta and correlation to buy & hold.
- **Sharpe** (points: the stored matrix, and HSI futures daily bars) = mean / sample stdev of the daily net
  points × √252, with no risk-free rate and with no-trade days included. Weekly and monthly points runs use
  their measured bars per year. The two are in different units and should not be compared directly.
- Points drawdown is measured from a running peak that starts at 0.

### Strategies included

Every strategy is a published textbook rule and emits a direction only. Clocks, confirm, and session
flatten stay in `composition/`. The session row (dates or year) is on the page for every strategy. The
lab controls (recipe, exit timeframe, entry, clock, after the flip, ATR, cost, confirm, flatten) appear
only for HSI futures 1m, 5m, 30m, and 1h ATR SuperTrend, which read the stored matrix. The first selectable recipe is
SuperTrend Fast Response (ATR 10, factor 2.5, smoothing 2, 5-minute clock at 09:30, re-enter, flatten
at the day-session close). A second recipe adds a daily SuperTrend confirm as a separate signal.
That confirm is not in the stored results, so the page lists the recipe but does not let it be picked.

| id | Rule |
| --- | --- |
| `td-sequential` | DeMark TD Sequential. Setup: 9 consecutive closes below (above) the close 4 bars earlier, started by a price flip; optional perfection filter. Countdown: 13 closes ≤ low (≥ high) 2 bars earlier, bar 13 must reach the close of countdown bar 8 (else deferred "+"), cancelled by an opposite setup or a close through TDST; optional recycling. Trade on Setup 9, Countdown 13, or either; the opposite signal exits (or reverses). |
| `atr-supertrend` | EMA-smoothed close against a ratcheting ATR band. Long above the line, flat or short below. |
| `sma-cross` | Long while the fast SMA is above the slow SMA, flat or short below. |
| `donchian-breakout` | Enter on a close beyond the previous N-bar channel, leave on a close beyond the opposite M-bar channel. |
| `rsi-reversion` | Buy when Wilder RSI closes below the oversold level, leave above the exit level. An SMA filter gates entries. |

### Add a strategy

Create `backtest/strategies/my-strategy.js`:

```js
import { sma } from '../engine/indicators.js';

export default {
  id: 'my-strategy',                       // stable: used in share links
  name: 'Close above SMA', short: 'SMA', summary: 'Long while the close is above its N-bar SMA.',
  tags: ['Trend'],
  params: [{ key: 'period', label: 'Period', type: 'number', default: 100, min: 2, max: 400, step: 1 }],
  run(bars, p) {
    const avg = sma(bars.map((b) => b.close), p.period);
    return {
      // Only use bars[0..i] to decide target[i].
      target: bars.map((b, i) => (avg[i] == null ? null : b.close > avg[i] ? 1 : 0)),
      overlays: [{ name: `SMA ${p.period}`, color: '#38bdf8', values: avg }],   // optional
      // markers: [{ index, position: 'above'|'below', text, color, kind }]     // optional
      // panes:   [{ name, series: [{ name, values, color, type: 'line'|'histogram' }], levels: [] }]
    };
  },
};
```

Optional: `zh`, `notes: { entry, exit, caution }`, `presets: [{ id, label, params }]`,
`sensitivity: { x: { key, values }, y: { key, values }, valid? }` for the 5 × 5 grid, and
`check(params)`, which returns an error message or `''`.

Register it in `backtest/strategies/index.js` (`STRATEGIES`). The form is generated from
`params` (`number`, `select` with `options`, `boolean`). `npm test` automatically runs the
contract and no-look-ahead tests on every registered strategy; add a hand-worked case of your
own in `backtest/tests/`.

### Add a price-data source

A provider (see `backtest/providers/index.js`) is an object with `id`, `name`, `kind`
(`catalog` with `listSymbols()`, or `file`), and `load()` returning
`{ symbol, name, currency, bars: [{ time: 'YYYY-MM-DD', open, high, low, close, volume, dividend }], hasDividends, source: { name, url, note, asOf }, sample }`.
Bars must be daily, ascending and split-adjusted. Set `sample: true` for anything that is not real
market data; the page then shows a SAMPLE badge and banner. Register it in `PROVIDERS`.

Included: `site` (the committed daily CSVs) and `csv` (a CSV the visitor picks, read
locally). A browser-side API provider (e.g. one that needs an API key and sends CORS headers) can
be added the same way. The scheduled fetch's chart endpoint sends no CORS headers, which is why
the site serves prices as static files. HSI futures are a separate loader (`providers/hsi-futures.js`),
selected by the `HSImain` symbol rather than by the source dropdown.

To add tickers to the site data, edit `.github/backtest/prices/universe.json` and run the
"Backtest prices refresh" workflow (or `PYTHONPATH=.github/backtest python3 -m prices fetch --out .`).

### Price data

`backtest-prices.yml` runs at 06:30 HKT Tue–Sat (after the US close) and writes
`backtest/data/prices/<SYMBOL>.csv` (`date,open,high,low,close,volume,dividend,split`, from 1990
or listing), `manifest.json` and `recent.json` (last 160 bars of a few symbols for the landing
page). A symbol that fails keeps its previous file and is flagged `stale` (shown on the page).
Each refresh appends a few lines per file, so git history grows slowly.

The fetcher checks its dividend back-adjustment against the adjusted close reported with the
download (`adj_check` in the manifest). It matches to 1e-6 for 45 of 47 symbols; for 0005.HK and
9988.HK that adjusted close skips some of the dividends the download reports, and this site
applies all of them.

### Verification

- `backtest/tests/*.test.mjs`: RSI against the published Wilder/StockCharts example; hand-worked
  TD Setup / Countdown / deferral / TDST cancellation cases; fills, costs, shorts, reversals and risk
  exits with exact expected equity; metrics against values computed in Python; compounding of trade
  returns equals the equity change.
- `backtest/tests/page-browser.test.mjs`: the page in real Chrome with a synthetic score pack.
- `backtest/tests/reference/reference_check.py`: an independent stdlib-Python implementation of
  the data adjustment, TD Sequential, execution and metrics, compared trade by trade with
  the engine on real SPY data for nine configurations (every strategy, daily/weekly, long-only/long-short,
  costs, borrow, stop loss, ruin), plus a printed walk-through of the first TD trade for checking by hand.

## Movers

`/movers/` (formerly `/hk-movers/`) is a Traditional Chinese page with three views: **HSI 恒生指數** (95
official constituents), **HK 港股全市場** (turnover at least HK$10 million and market cap above HK$1 billion) and
**HSTECH 恒生科技指數** (30 official constituents today, 50 from 2026-12-07). Each view has a heat map, a
gainers table and a losers table (at most 10 each), and every ranked stock carries one related news preview.
The two index views also have a full constituents table. No quote vendor is named anywhere on the public page.

- **Index universe.** HSI and HSTECH views rank, count and map the priced members of the official roster. The HK
  filters (turnover, market cap) are for the whole-market view only and are never applied to an index view. The
  full constituents table lists every official member, with or without a quote or news; a member without a
  quote shows 暫無報價 and `—` instead of being dropped. HSTECH movers, breadth and heat map are built from the
  HSTECH members only, so a short list is shown short, not padded.
- **Official rosters and weights.** Source: Hang Seng Indexes Company, *Quarterly review results* announced
  2026-11-20 (`20261120T174500.pdf`), Appendix 1 (HSI, pp. 4-5) and Appendix 3 (HSTECH, pp. 8-9). The PDF's
  "before" column is the weighting of the current constituents on the review reference date 2026-11-18; the
  "after" column is the pro-forma result effective 2026-12-07 (implemented after the close of 2026-12-04). HSI stays
  at 95 constituents with weights re-capped; HSTECH grows from 30 to 50. The site uses the current roster and the
  "before" weights until the effective date. `scripts/hk-movers/index-rosters.json` holds both rosters as dated
  versions (the announced HSTECH version holds all 50 members with their official weights, cross-checked against an
  independent parse of the PDF in `test_hk_movers_rosters.py`); `select_version(index, today_hkt)` switches on the
  effective date, and the document's `roster` block publishes only the announced roster's date, size and how many
  members are added or removed (counts, no codes, no weights), never its member list. From 2026-12-07 the new
  version is the roster in force (`status` stays `current`, `weights_stage` becomes `post_review_pro_forma`).
  Note that the roster file itself is in the repo: if the site assemble uploads `scripts/`, it is fetchable. The published
  weights are as of 2026-11-18, not live: they drift with prices until the next review and the page says so.
  Regenerate after a review with `python3 scripts/hk_movers_rosters.py --pdf-text <pdftotext -layout output>`.
- **1D / 5D / 1M / YTD.** 1D is the current price against the previous close. The others are the current price against
  adjusted (前復權) daily closes on reference dates that the document publishes in `returns` and the table prints in
  its headers: 5D is the close 5 trading days before the latest bar, 1M the last trading day on or before the same
  calendar day one month earlier, YTD the last trading day of the previous calendar year. No bar on or before a
  reference date means `null`, shown as `—`, never an estimate. Public holidays come from the real bar calendar,
  not from a holiday table.
- **Collapsed by default.** The 成分股一覽 table of both index views shows only the first 10 rows of the current
  sort and says 顯示 10 / 共 N 隻; 展開全部 N 隻成分股 / 收合 buttons (above and below the table, `aria-expanded` and
  `aria-controls`, native keyboard activation) switch it. Collapsing only shortens the list: all members are loaded
  and sortable, sorting while collapsed takes the first 10 of the new order, and expanding keeps the sort and the
  view. Expansion and sort are kept per view across the 5-minute snapshot refreshes and view switches. The top-10
  movers lists above are separate and unchanged.
- **Sorting.** Each numeric header is a button inside a `th` with `aria-sort`; the first click sorts high to low, the
  next flips. Ties keep the official roster order in both directions and missing values always sort last. Sort
  choices are kept per view across refreshes. On phones the table scrolls inside its own region with the stock
  column pinned.

- **Breadth bar.** Advance / flat / decline counts are a stacked bar in the morning report's market-breadth style
  (`#008259` up, grey flat, `#A50034` down), with actual counts, a legend with shares, an `aria-label`, and a
  safe empty state.
- **Honest lists.** The gainers list holds only stocks that really rose and the losers list only those that fell,
  never padded with the other side. Under 10 the heading reads 實際 N 隻 · 最多 10 隻 and a note says why.
- **News freshness.** A headline is used only if its time parses, is not in the future and is at most 72 hours old
  (same HKT day preferred). The collector queries Google News with `when:1d` then `when:3d` and post-filters;
  the page applies the same gate against the current time, so older cached headlines show 暫無近3日相關新聞.
- **Refresh.** `updated_at_hkt` is when the collector run started (a run takes about a minute and the next starts
  300 s after it finishes), not a quote time, so the page calls it a snapshot, not a stream. It re-checks every
  60 s in trading hours (5 min otherwise), on focus, tab visibility and reconnect, never with two requests at once.
  A failed or invalid response keeps the last good snapshot and shows 更新失敗. View, sector, stock, sort and weight
  choices persist.
- **Market state.** Two clocks are kept apart: the Asia/Hong_Kong wall clock (whatever the viewer's time zone) decides
  the session now, and the document's `market_session` is only what the collector wrote when it ran, shown as
  快照時段 next to 現時. `marketStatus()` in `movers/lib.js` is the one place that decides, on the weekday schedule
  09:00 pre-open, 09:30 morning, 12:00-13:00 lunch, 13:00 afternoon, 16:00-16:10 closing auction, closed after 16:10:
  in an active session a snapshot older than 10 minutes is flagged 快照過時 (and a snapshot taken before 13:00 is
  never current once the afternoon runs); during lunch and after the close nothing trades, so an old snapshot shows
  as 午間休市 / 已收市 with its timestamp, age and the next scheduled open, not as a warning. A calm state still says
  so when the snapshot predates the end of the session before it (the morning close minus 10 minutes, or the 16:10
  close), and the warning returns for a snapshot from a missing earlier session or older than four days. There is no
  holiday or half-day table in this repository and none is invented: public holidays read as weekdays, so the page
  says it follows the weekday schedule and hedges the "no snapshot today" and "earlier than the close" notes for a
  possible holiday or half day. If the collector ever publishes OpenD's own market state, it can replace that guess;
  the collector is not changed here.

```
movers/index.html, app.js, movers.css         page, shared chrome (theme.css + site.js)
movers/lib.js                                 pure helpers: formatting, ranking, sorting, freshness gates, validation, treemap layout
movers/poll.js                                background refresh controller (no overlap, backoff, recovery)
movers/data/sample.json                       labelled demo document (data_source "demo"), also the offline fallback
functions/movers/data/latest.js               Pages Function for GET /movers/data/latest (the shared implementation)
functions/hk-movers/data/latest.js            same document at the old GET /hk-movers/data/latest (kept for the running collector and cached pages)
scripts/hk_movers_sync.py                     collector for a machine with a local OpenD
scripts/hk_movers_rosters.py                  official HSI / HSTECH roster file: PDF parser, dated versions, date-aware selection
scripts/hk_movers_returns.py                  5D / 1M / YTD reference dates, returns, history cache and batched refresh
scripts/hk-movers/index-rosters.json          the two official rosters with weights, pages, as-of and effective dates
scripts/hk_movers_names.py                    Traditional Chinese stock names from the exchange list (7-day cache)
scripts/hk_movers_news.py                     one Traditional Chinese headline per stock (Google News HK RSS)
scripts/hk_movers_demo.py                     regenerates sample.json (seeded, synthetic)
scripts/hk-movers/sector-map.json             113 English plate names + Chinese aliases -> 12 macro sectors (edit to re-group)
scripts/hk-movers/schema.json                 JSON Schema of the document
```

| Item | Value |
| --- | --- |
| Route | `GET /movers/data/latest` (canonical) and `GET /hk-movers/data/latest` (old path, same document, same KV key). `/*` invokes Functions and neither path is excluded. `_redirects` still owns `/hk-movers`, `/hk-movers/`, and `/hk-movers/data/sample.json` |
| Old page URL | `_redirects` sends `/hk-movers`, `/hk-movers/` and `/hk-movers/data/sample.json` to the `/movers/` equivalents with 301. The old data route is deliberately not redirected: it stays a live Function, so the collector, cached pages and anything polling it keep working without depending on how Pages orders redirects and Functions. Redirects do not carry a `?query` on their own in the documented behaviour, so verify `?view=hstech` on the preview before relying on it. |
| KV key | `hk-movers:latest.json` |
| Binding | `env.HK_MOVERS`, else `env.HSI_BARS` (already bound). Add a dedicated `HK_MOVERS` binding later and the Function switches with no code change. |
| Response header | `X-HK-Movers-Source`: `kv:HK_MOVERS`, `kv:HSI_BARS` or `demo` (plus `X-HK-Movers-Reason` when it is `demo`) |
| Empty or invalid KV | The Function returns `sample.json` (`data_source: "demo"`). The page also falls back to `/movers/data/sample.json` when the route is missing, as in `npm run serve`, and shows a 示範數據 banner. `?demo=1` forces the demo. |

Top-level keys: `schema_version`, `data_source`, `updated_at_hkt`, `market_session`, `hsi`, `hk_market`,
`macro_sectors`, `movers`, `news`, plus the optional `hstech`, `returns`, `hsi.members`, `hsi.roster`,
`hstech.members`, `hstech.roster` and `movers.hstech` (see `scripts/hk-movers/schema.json`; `schema_version` stays 1). Impact is
`change % x market cap`, shown as 近似影響度 and never as official index points.

Collector, run next to OpenD (`127.0.0.1:11111`, LV1; checked against futu-api 10.12.7208). Credentials are never in the repo:

```bash
python3 scripts/hk_movers_sync.py --out /tmp/hk-movers-latest.json
HK_MOVERS_KV_NAMESPACE_ID=<namespace id> python3 scripts/hk_movers_sync.py --push-kv   # wrangler login or CLOUDFLARE_API_TOKEN
python3 scripts/hk_movers_sync.py --push-kv --wrangler-bin /path/to/wrangler            # or env HK_MOVERS_WRANGLER_BIN; default `npx wrangler`
python3 scripts/hk_movers_demo.py --out movers/data/sample.json                       # refresh the demo file
```

What the collector handles, as measured on a real OpenD:

- SDK replies are `(ret, data)` or longer (`get_heat_map_data` returns `(ret, df, None, total)`); `get_top_movers_rank(market, sort_dir, count, ...)` takes `RankSortDir.DESCENDING/ASCENDING`, returns `(0, (all_count, df))`, and names the code column `security`.
- The main flow snapshots every share from `get_stock_basicinfo(Market.HK, SecurityType.STOCK)` (codes `00001`-`09999`, the exchange list's 分類; about 2,800 codes in 8 `get_market_snapshot` calls) plus the HSI constituents, then applies the turnover and market cap filter locally. `get_top_movers_rank` is only the fallback when that share list is empty.
- `get_owner_plate` is called only for HSI constituents and qualifying shares in the share list, in batches of 200. A failing batch is halved until the bad code is skipped. REITs (分類 房地產投資信託基金) are labelled `REITs` without a call. The 113 industry plates come back with `plate_type` `OTHER`, so rows match by `INDUSTRY` type or by a plate name from the heat map or `sector-map.json`.
- Numeric snapshot fields go through `_num()`, so pandas `NaN`/`Inf`/`None` read as 0 and never break `qualifies()` or `rank()`.
- With `--wrangler-bin .../node_modules/.bin/wrangler`, wrangler runs in the directory above `node_modules` so its `.cache` write does not fail with `EACCES`.
- Plate names from the heat map and `get_owner_plate` are English. `sector-map.json` lists all 113 with a Traditional Chinese display name and sector; names it does not know show as 其他 and are printed so the table can be extended.
- Stock names come from the exchange's Traditional Chinese securities list (standard library only, cached 7 days in `/tmp/hkex_names_tc.json`, override with `--names-cache`).
- News comes from Google News Hong Kong RSS (`zh-HK`). Titles drop the trailing outlet, times are HKT, and any headline or source that names a quote vendor is skipped. The gateway's own news search is a backup only when its result is Chinese and vendor-free.

The pure pipeline and every adapter are unit tested with fake SDK replies in the measured shapes. The site has no dark theme, so this page has none either.

### Index tables: collector update and migration checklist

The index tables need a newer collector and a new page deploy, in this order, and each step is safe on its own.

1. **Page and Functions first (News Analyst, full-site assemble only).** The page tolerates an old document:
   no `hstech` block means the HSTECH tab says its data is not provided yet, no `members` means the table says so,
   no `returns` shows `—` in the 5D / 1M / YTD columns. The old `/hk-movers/data/latest` Function and the KV key
   `hk-movers:latest.json` do not change, so the running collector keeps feeding the page.
2. **Collector on the box with OpenD.** Pull this branch, then restart the existing run loop with the same
   arguments. Nothing needs configuring: it reads `scripts/hk-movers/index-rosters.json` from the checkout and keeps its
   history cache in `/tmp/hk_movers_history.json` (`--history-cache`). New flags, all optional:
   `--rosters` (roster file), `--history-cache`, `--history-batch` (default 25 codes per run, 0 turns the returns off and
   leaves the old behaviour for those columns), `--history-delay` (default 0.6 s between history requests).
3. **First day.** Constituent history is fetched oldest-first, at most 25 codes per run, at most once per HK day per
   code, so the 5D / 1M / YTD columns fill in over the first few runs; members without history yet show `—`. A failed
   request for one code (quota, delisted, network) leaves that code `—` and does not stop the run. History quota is
   counted per distinct code over a rolling window and is account-dependent: HSI (95) + HSTECH (30) + the index calendar
   is about 120 distinct codes, 140 or more once the 50-member HSTECH roster takes effect. If the gateway reports the quota is
   exhausted, lower `--history-batch` or accept `—` for the remaining codes.
4. **Quarterly review.** Replace the roster file with the new announcement (`hk_movers_rosters.py --pdf-text`), commit
   it with the new `effective_from`; the page switches by date. Weights are as published on the reference date.
5. **Rollback.** Start the previous collector build: the document it writes is still valid for the new page.

Not verified live: this was built without OpenD access. The roster parser runs against the real PDF text; the collector, the
history fetch (`request_history_kline`, `KLType.K_DAY`, `AuType.QFQ`, the HSTECH index code `HK.800700`) and the
quota behaviour are covered only by fixtures that mimic the measured reply shapes. Check the first live run's
document (`hstech.index.last`, `returns`, a few `members[].ret_*`) before announcing the feature.

## Host migration to news-chart.com

`SITE_ORIGIN` in `scripts/seo-meta.mjs` is `https://news-chart.com`. Repo pages, `robots.txt`, `llms.txt`, the committed sitemap, IndexNow, and the politician-tracker `base_url` use that origin. `newsandchart.com` and `adrnnng.com` are later aliases. They redirect path-by-path at the host, not in `_redirects`.

This repo does not deploy, attach a domain, or edit DNS. News Analyst remains the only production assembler. `publish.sh` / `check_sections.sh` (outside this repo) fetch `main`, assemble this tree with `news/` and the `/latest` rules, and upload to Pages project `adrnnng`. A repo-only `wrangler pages deploy` replaces the deployment and deletes `news/` and `/latest`. Do not run it. Do not target project `adrnnng-bot-office`.

Leave these identifiers as they are: Pages project `adrnnng`, the `HSI_BARS` KV binding and its namespace id, the IndexNow key file, `notify-host.yml` webhook secret names, Buttondown sender `https://buttondown.com/news-chart` and embed action `https://buttondown.com/api/emails/embed-subscribe/news-chart`, Buttondown mail records, `news@adrnnng.com` and any other mailbox, author Adrian Ng, the ADRRR name, wordmarks, and the tools.json tagline. X stays `https://x.com/adrnnng` and `twitter:site` stays `@adrnnng`.

### Historical canonicals

Morning Report HTML for dates already published lives outside this repo. Those journals already carry `https://adrnnng.com` canonicals. This change does not read them, rewrite them, or rebuild them. Do not run the news builder with `--all`.

`stampHtml` refreshes site chrome only: `og:locale`, `twitter:site`, the `adrnnng-site` and `adrnnng-breadcrumb` JSON-LD blocks, NewsArticle `publisher.logo` when a NewsArticle is already present, and `article:published_time` when the page already has a timestamp. It does not change an existing `<link rel="canonical">`, `og:url`, title, headline, or body. Assemble of a historical file therefore keeps the old canonical attribute and the prose, including finance figures and mailboxes.

`/sitemap.xml` and `/news/feed.xml` are generated from `SITE_ORIGIN` plus the edition path. They do not copy the canonical attribute. After the first assemble of this commit, a historical edition can still say `canonical = https://adrnnng.com/news/YYYYMMDD/` while the sitemap and feed list `https://news-chart.com/news/YYYYMMDD/`. That split is expected until the metadata pass below. Do that assemble only after `https://news-chart.com` serves HTTPS, so the new locs resolve.

The explicit metadata pass is a separate News Analyst edit, after HTTPS, and it is not `--all`. On historical files only, replace the host inside absolute site URLs. Leave every sentence, number, and byline as written. Fields in scope when the value is on `https://adrnnng.com`: `link rel=canonical`, `og:url`, `og:image`, `twitter:image`, JSON-LD `url` / `mainEntityOfPage` / `@id` / logo that the builder wrote, and absolute internal links the builder wrote (including politician-tracker reader links). Out of scope: article prose, finance data, Adrian Ng, mailboxes, Buttondown, and external citations.

### Outside this repo, after HTTPS only

Switch these news-builder inputs together, for new editions, only after `https://news-chart.com` answers with a working certificate. Do not switch them in advance, and do not rebuild history to apply them:

- `SITE_URL`
- `BASE`
- `base_url`
- `latest_json`, when a field is an absolute URL on the old host (`report_url` in `scripts/preview/latest.json` is a path, `/news/YYYYMMDD/`)
- politician-tracker reader links written into news HTML

New editions published after that switch use `https://news-chart.com` from the start.

### Staged cutover

1. Land this PR. It does not deploy.
2. Attach `news-chart.com` to Pages project `adrnnng` and take it off the parking redirect. A certificate alone is not enough: at the time of this change `https://news-chart.com/` 302s to `https://news-chart-com.l.ink/`, and `https://newsandchart.com/` 302s to `https://newsandchart-com.l.ink/`. `https://adrnnng.com/` still returns 200. Step 2 is done only when `https://news-chart.com/` returns this site with 200 on `/`, `/backtest/`, `/politician-tracker/`, `/news/`, `/sitemap.xml`, `/robots.txt`, `/news/feed.xml`, and one existing `/news/YYYYMMDD/`. No old-host redirect yet. The deploy that proves those URLs can be the current production upload (old canonicals). Do not assemble this commit until that 200 is real.
3. Switch the outside-repo inputs listed above. Do not run `--all`.
4. News Analyst production assemble: `publish.sh` / `check_sections.sh` only, project `adrnnng`, repo plus `news/` plus `/latest`.
5. Optional metadata pass on historical journals, same window or immediately after, fields listed above only.
6. Fetch the new host again: a new edition and an old edition path, both HTTPS 200, routes unchanged.
7. Only then, at the host, 301 `adrnnng.com`, `www.adrnnng.com`, `newsandchart.com`, and `www.newsandchart.com` to the same path on `https://news-chart.com`. Do not put those rules in `_redirects`. A `/*` redirect to `https://news-chart.com` loops once that hostname is on this project.
8. Ping IndexNow after the live host is `news-chart.com` (`scripts/ping-indexnow.mjs` submits `SITE_ORIGIN`).

### Rollback

Revert this commit. News Analyst republishes the previous `main` the same way: assemble repo plus `news/` plus `/latest` to project `adrnnng`. If step 7 has not run, the old host is still the serving host. If step 7 has run, remove those host redirects before republishing the old canonical. Do not delete the Pages project, the KV namespace, or the IndexNow key. Do not upload the repo without `news/`.

### Tests

`npm test` and `npm run check`. The suite pins `SITE_ORIGIN`, refuses a `news-chart.com` rule in `_redirects`, keeps the Buttondown `/adrrr` sender, and checks that assemble leaves a historical canonical, `og:url`, and prose in place while the sitemap uses the new origin.

## Deploying, and how the News Analyst upload fits in

Nothing in this repo deploys to Cloudflare. Pushes to `main` trigger `notify-host.yml`, which
pings the host; the News Analyst uploads `/news/` with Wrangler around 08:15 HKT. A Pages direct
upload replaces the entire deployment, so every upload must contain both this repo's files and
`news/`. The project name in the command below stays `adrnnng`. Run it only after `https://news-chart.com` serves HTTPS, and only on the assembled folder:

```bash
git -C adrnnng pull origin main
adrnnng/scripts/assemble-deploy.sh /tmp/site --news ./news-output   # writes sitemap.xml
npx wrangler pages deploy /tmp/site --project-name adrnnng --branch main
node adrnnng/scripts/ping-indexnow.mjs --site /tmp/site || true      # after the upload is live
```

`assemble-deploy.sh` copies the tracked site files (minus `.github/`, `scripts/`, tests, docs),
then the News Analyst's folder into `news/`. It then rewrites `assets/news-preview.json` and
the static home cover from the newest `news/YYYYMMDD/index.html` (href, kicker, dek, stories,
markets, and `serp_hook`), and patches `news/index.html` with the archive meta description, a
`<title>` aligned to the og:title (港股美股), and a static Buttondown card. It does not rewrite
daily edition titles. Those already come from News Analyst: `serp_hook` in
`digest/data/YYYY-MM-DD.json` (also `YYYYMMDD.json`), copied into the day-page
`<title>` as `{serp_hook}｜{M}月{D}日港股美股盤前早報 — ADRRR`, with a dated fallback and no
empty hook prefix when the field is missing. Pass that digest directory with
`ADRRR_DIGEST_DIR` or place it at `../digest/data` next to this repo; otherwise the hook
written into `news-preview.json` is taken from `news/latest.json`, a JSON sidecar, a
`<meta name="serp_hook">` tag, or the edition `<title>`. An empty string is kept when the
field is present but blank.

It then stamps public HTML with Organization and WebSite JSON-LD (`og:locale=zh_HK`, `twitter:site=@adrnnng`, breadcrumbs on sections and editions). Day pages keep their News Analyst titles, headlines, prose, and any canonical or `og:url` already on the file. If a day page already has `NewsArticle` JSON-LD, the stamp adds `publisher.logo` (the apple-touch icon) and copies `datePublished` into `article:published_time` when that timestamp is already on the page. It does not add `SearchAction` or `FAQPage`. There is no site search. Historical canonicals are not rebuilt; see the host-migration section.

`/news/feed.xml` is written from the edition files in that upload: one item per `/news/YYYYMMDD/`, using that page's title and description. `pubDate` is set only when the page already has a timestamp. `dc:date` is the edition date in the path.

The script then writes `/sitemap.xml` from the merged tree. `/` and `/news/` `lastmod` values are at least the preview edition date, so a morning publish moves those entries even when the file mtime is still the previous UTC day. Other URLs keep their own file mtime.
That index lists every HTML page present (`/`, `/backtest/`, `/politician-tracker/`, static
member pages), plus `sitemap-news.xml` for `/news/YYYYMMDD/` editions. `/hsi-lab/` redirects
to `/backtest/` and is not a separate HTML page, so it is listed only if an `index.html` is
actually in the upload.
Editions from today or yesterday in Hong Kong also go in `news-sitemap.xml` (Google News,
`<news:language>zh-Hant</news:language>`), and
the index includes that fragment only when one exists. `news/` is reserved: it is registered in
`tools.json` with `owner: "news-analyst"`, and `npm run check` fails if the repo ever contains
it. A hand upload of the repo checkout plus `news/` still works if you run
`node scripts/home-preview.mjs --site <dir>` and
`node scripts/build-sitemap.mjs --site <dir>` on that folder before Wrangler. The committed
sitemap has no daily editions, because `news/` is not in the repo. The committed
`assets/news-preview.json` is only the fallback copy; every assemble overwrites the upload.

The landing reads `news/latest.json` after load and uses `date`, `headline`, `summary`,
`image_url`, `image_credit`, `source_name`, `source_url`, and `report_url`. `image_url` is the
photo on the page; the daily file points it at a WebP under `/news/img/YYYYMMDD/`. Other keys,
including `image_url_original`, are ignored. The News Analyst publishes that file with the daily
report. The only copy in this repo is `scripts/preview/latest.json`, and `assemble-deploy.sh`
does not upload `scripts/`.

This repo owns the site root outside `news/`: `index.html`, `404.html`, `robots.txt`, `llms.txt`,
the IndexNow key file, `_headers`, `_redirects`, `assets/`, `backtest/` (without `backtest/tests/`),
and `politician-tracker/`. `publish.sh` still writes a `Disallow: /` robots.txt only when the repo
has none, so the committed file wins. It must not append `X-Robots-Tag: noindex` on `/*`;
`_headers` detaches that header on public HTML and sets it for `/api/` plus
`/politician-tracker/data.json`, `/news/latest.json`, and `/assets/tools.json`.
Those JSON rules stay below the `/news/*` and `/politician-tracker/*` detaches:
Cloudflare applies `_headers` in file order, and a later `!` would remove the
noindex. After `wrangler pages deploy`, ping IndexNow with
`node scripts/ping-indexnow.mjs --site <deploy_dir>`.
`404.html` must be in every upload. Without it, Pages treats the site as a single-page app and serves `index.html`
with status 200 for unknown paths, including `/backtest/tests/`. `_redirects` only aliases
`/backtesting` to `/backtest/`, `/hsi-lab` to the HSI futures recipe, and `www.adrnnng.com` to `https://adrnnng.com`. It does not redirect to `news-chart.com`. `/favicon.ico` is the same file as
`assets/brand/favicon.ico`. Both are the NC mark built by `scripts/build-nc-favicon.py` from the unmodified N and C in `news-chart.svg`, black `#111111` on a white `#ffffff` field, at 16, 32, and 48 pixels. HTML links use `?v=nc-2026-11-13`. The header wordmark and OG image stay the full News Chart mark. The apple-touch icon is this same NC mark at 180 pixels. The News
Analyst merges the `/latest` redirect rules at upload time and does not write a root `index.html`.

Sitemap files are static XML written at assemble time. This repo has no Pages Function that
could return 500 for them. Titles are XML-escaped, and characters XML 1.0 forbids are stripped,
so a news title cannot make the document malformed. A direct fetch of `/sitemap.xml` returns 200.

## Disclaimer

Research and education only. Not investment advice. Backtests are hypothetical, use historical
data that may contain errors, and do not predict future results.
