"""The tracker page is indexable unless site.noindex is turned back on."""

import json
import re
import unittest
from datetime import datetime

from tracker.render import render_page


def _page(noindex: bool) -> str:
    cfg = {
        "site": {
            "base_url": "https://news-chart.com",
            "path": "politician-tracker",
            "home_url": "/",
            "archive_url": "/news/",
            "noindex": noindex,
        }
    }
    payload = {"trades": [], "vip": [], "window_start": "2026-06-01"}
    return render_page(cfg, payload, datetime(2026, 10, 22, 7, 5))


class SeoTests(unittest.TestCase):
    def test_default_page_is_indexable_and_has_social_tags(self):
        html = _page(False)
        title = "美國國會議員持股追蹤｜政治人物交易動向（STOCK Act） — News Chart"
        description = "每日約早上 7:05（香港時間）更新美國國會議員 STOCK Act 交易申報，追蹤重點政治人物持股與熱門美股買賣動向。News Chart by ADRRR。"
        self.assertNotIn("noindex", html)
        self.assertIn('<html lang="zh-Hant-HK">', html)
        self.assertIn(f"<title>{title}</title>", html)
        self.assertIn(f'<meta name="description" content="{description}">', html)
        self.assertIn('<link rel="canonical" href="https://news-chart.com/politician-tracker/">', html)
        self.assertIn(f'<meta property="og:title" content="{title}">', html)
        self.assertIn(f'<meta property="og:description" content="{description}">', html)
        self.assertIn('<meta property="og:url" content="https://news-chart.com/politician-tracker/">', html)
        self.assertIn('<meta property="og:image" content="https://news-chart.com/assets/brand/og-image.png">', html)
        self.assertIn(f'<meta name="twitter:title" content="{title}">', html)
        self.assertIn(f'<meta name="twitter:description" content="{description}">', html)
        self.assertIn('"@id":"https://news-chart.com/#organization"', html)
        self.assertIn('"item":"https://news-chart.com/"', html)
        self.assertIn('"name":"美國國會議員持股追蹤","item":"https://news-chart.com/politician-tracker/"', html)
        self.assertIn('<h1>美國國會議員持股追蹤<span class="zh">Politician Tracker</span></h1>', html)
        self.assertNotIn("adrnnng.com", html)
        self.assertNotIn("Politician Tracker · 政治人物持股動向", html)
        self.assertIn('alt="News Chart"', html)
        self.assertIn("/assets/brand/news-chart-white.svg", html)
        self.assertIn('"author":{"@type":"Organization","name":"ADRRR"}', html)
        self.assertIn('"name":"News Chart"', html)
        self.assertIn('<meta name="twitter:card" content="summary_large_image">', html)
        self.assertIn('name="description"', html)
        self.assertIn('<meta property="og:locale" content="zh_HK">', html)
        self.assertIn('<meta name="twitter:site" content="@adrnnng">', html)
        self.assertIn('"@type":"Organization"', html)
        self.assertIn('"@type":"WebSite"', html)
        self.assertIn('"sameAs":["https://www.instagram.com/news_chart/","https://www.threads.com/@news_chart","https://www.facebook.com/profile.php?id=61598150613108","https://www.youtube.com/@news-chart","https://newschart.substack.com/"]', html)
        for block in re.findall(r'<script type="application/ld\+json"[^>]*>(.*?)</script>', html, re.S):
            json.loads(block)
        self.assertNotIn('SearchAction', html)
        self.assertNotIn('FAQPage', html)

    def test_noindex_flag_still_emits_the_robots_meta(self):
        html = _page(True)
        self.assertIn('<meta name="robots" content="noindex,nofollow,noarchive">', html)
        self.assertIn('<meta name="twitter:card" content="summary_large_image">', html)
