import unittest

import httpx

from main import app


class SecurityHeadersTests(unittest.IsolatedAsyncioTestCase):
    async def test_only_first_game_rules_page_can_be_framed_same_origin(self):
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://test"
        ) as client:
            embedded = await client.get("/zasady/zasady.html?first-game=1")
            standalone = await client.get("/zasady/zasady.html")

        embedded_directives = {
            parts[0]: parts[1:]
            for directive in embedded.headers["content-security-policy"].split(";")
            if (parts := directive.split())
        }
        standalone_directives = {
            parts[0]: parts[1:]
            for directive in standalone.headers["content-security-policy"].split(";")
            if (parts := directive.split())
        }
        self.assertEqual(embedded.status_code, 200)
        self.assertEqual(embedded.headers["x-frame-options"], "SAMEORIGIN")
        self.assertEqual(embedded_directives["frame-ancestors"], ["'self'"])
        self.assertEqual(standalone.status_code, 200)
        self.assertEqual(standalone.headers["x-frame-options"], "DENY")
        self.assertEqual(standalone_directives["frame-ancestors"], ["'none'"])

    async def test_youtube_is_allowed_only_on_board_pages(self):
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://test"
        ) as client:
            for path in ("/plansza/", "/plansza/index.html", "/"):
                with self.subTest(path=path):
                    response = await client.get(path)
                    self.assertEqual(response.status_code, 200)
                    directives = {
                        parts[0]: parts[1:]
                        for directive in response.headers["content-security-policy"].split(";")
                        if (parts := directive.split())
                    }
                    expected = ["'self'", "https://www.youtube.com"] if path.startswith("/plansza/") else ["'self'"]
                    self.assertEqual(directives["script-src"], expected)
                    self.assertEqual(directives["frame-src"], expected)
                    self.assertEqual(directives["object-src"], ["'none'"])
                    self.assertEqual(directives["frame-ancestors"], ["'none'"])
