import unittest

import httpx

from main import app


class SecurityHeadersTests(unittest.IsolatedAsyncioTestCase):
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
