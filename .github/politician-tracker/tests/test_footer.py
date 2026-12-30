"""Shared footer on the tracker page. Page data and logic stay as they are.

data.json stays in p.data-feed above the footer. It is not a footer anchor:
site.js replaces footer data-site-footer when its anchors differ from
footerInner() in assets/js/chrome-html.js.
"""

import unittest
from datetime import datetime
from pathlib import Path

from tracker.render import SHARED_FOOTER, render_page

SECTION_LINKS = [
    ('/news/', '晨報'),
    ('/movers/', '港股異動'),
    ('/politician-tracker/', '政治人物持股動向'),
    ('/backtest/', '策略回測'),
    ('/blog/', 'Blog'),
    ('/about/', '關於與聯絡'),
]
PUBLIC_LINKS = [
    'https://buttondown.com/news-chart',
    'https://newschart.substack.com/',
    'https://www.youtube.com/@news-chart',
    'https://www.instagram.com/news_chart/',
    'https://www.facebook.com/profile.php?id=61598150613108',
    'https://www.threads.com/@news_chart',
]


def _footer(html: str) -> str:
    return html.split('<footer class="site-footer" data-site-footer>', 1)[1].split('</footer>', 1)[0]


class FooterTests(unittest.TestCase):
    def _page(self):
        cfg = {
            "site": {
                "base_url": "https://news-chart.com",
                "path": "politician-tracker",
                "home_url": "/",
                "archive_url": "/news/",
            }
        }
        return render_page(cfg, {"trades": [], "vip": [], "window_start": "2026-06-01"}, datetime(2026, 10, 22, 7, 5))

    def test_rendered_footer_is_the_shared_footer_and_data_json_stays_above_it(self):
        html = self._page()
        self.assertIn(SHARED_FOOTER, html)
        self.assertNotIn('<footer class="foot">', html)
        footer = _footer(html)
        self.assertIn("不構成投資建議", footer)
        self.assertIn('href="/assets/css/footer.css"', html)
        for href, label in SECTION_LINKS:
            self.assertIn(f'<a href="{href}">{label}</a>', footer)
        for href in PUBLIC_LINKS:
            self.assertEqual(footer.count(f'<a href="{href}" target="_blank" rel="noopener noreferrer"><svg '), 1, href)
        self.assertIn('<span>電子報</span>', footer)
        self.assertNotIn('Newsletter', footer)
        for name in ('Substack', 'YouTube', 'Instagram', 'Facebook', 'Threads'):
            self.assertIn(f'<span>{name}</span>', footer)
        self.assertNotIn('/contact/', footer)
        self.assertNotIn('data.json', footer)
        before, _, _after = html.partition('<footer class="site-footer" data-site-footer>')
        self.assertIn('<p class="data-feed"><a href="/politician-tracker/data.json">data.json</a></p>', before)
        header = html.split("<header", 1)[1].split("</header>", 1)[0]
        mast = header.split('<div class="mast-r">', 1)[1].split("</div>", 1)[0]
        self.assertNotIn("/about/", mast)
        self.assertNotIn("Morning Report", header)
        self.assertNotIn('class="box"', header)
        self.assertNotIn('class="nv"', header)
        self.assertNotIn('target="_blank"', header)
        self.assertIn('aria-label="News Chart home"', header)
        self.assertIn('src="/assets/brand/news-chart-white.svg"', header)
        self.assertNotIn("政治人物持股動向</span>", header)
        self.assertIn('<button class="nav-toggle" aria-label="Menu" aria-expanded="false">', header)
        self.assertIn('<a href="/news/">晨報</a>', mast)
        self.assertIn('<a href="/movers/">港股異動</a>', mast)
        self.assertIn('<a href="/politician-tracker/" aria-current="page">政治人物持股動向</a>', mast)
        self.assertIn('<a href="/backtest/">策略回測</a>', mast)
        self.assertIn('<a href="/blog/">Blog</a>', mast)
        self.assertNotIn('href="/blog/" aria-current', mast)
        self.assertLess(mast.index("/news/"), mast.index("/movers/"))
        self.assertLess(mast.index("/movers/"), mast.index("/politician-tracker/"))
        self.assertLess(mast.index("/politician-tracker/"), mast.index("/backtest/"))
        self.assertLess(mast.index("/backtest/"), mast.index("/blog/"))

    def test_served_page_footer_matches_the_renderer_and_is_in_the_html(self):
        served = Path(__file__).resolve().parents[3].joinpath("politician-tracker", "index.html").read_text()
        rendered = self._page()
        self.assertIn(SHARED_FOOTER, served)
        self.assertEqual(_footer(served), _footer(rendered))
        self.assertNotIn('<footer class="foot">', served)
        before, _, _after = served.partition('<footer class="site-footer" data-site-footer>')
        self.assertIn('<p class="data-feed"><a href="/politician-tracker/data.json">data.json</a></p>', before)
        self.assertNotIn('data.json', _footer(served))
        header = served.split("<header", 1)[1].split("</header>", 1)[0]
        self.assertIn('aria-label="News Chart home"', header)
        self.assertIn('src="/assets/js/site.js"', served)
        self.assertIn('<a href="/news/">晨報</a>', header)
        self.assertIn('<a href="/movers/">港股異動</a>', header)
        self.assertIn('<a href="/politician-tracker/" aria-current="page">政治人物持股動向</a>', header)
        self.assertIn('<a href="/backtest/">策略回測</a>', header)
        self.assertIn('<a href="/blog/">Blog</a>', header)
        self.assertNotIn("Morning Report", header)
        self.assertNotIn('class="nv"', header)
