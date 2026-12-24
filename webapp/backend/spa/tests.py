import shutil
import tempfile
from pathlib import Path

from django.test import SimpleTestCase, override_settings

INDEX_HTML = '<!doctype html><title>Okane</title><div id="root"></div>'


class FrontendTestCase(SimpleTestCase):
    """Serves a small built frontend from a temporary directory."""

    def setUp(self):
        dist = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, dist)
        (dist / "index.html").write_text(INDEX_HTML)
        (dist / "assets").mkdir()
        (dist / "assets" / "app.js").write_text("console.log('okane')")
        (dist / "favicon.svg").write_text("<svg/>")
        settings = override_settings(WHITENOISE_ROOT=dist)
        settings.enable()
        self.addCleanup(settings.disable)


class SinglePageRouteTests(FrontendTestCase):
    def test_opening_the_dashboard_directly_serves_the_entry_page(self):
        response = self.client.get("/dashboard")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.content.decode(), INDEX_HTML)
        self.assertEqual(response["Content-Type"], "text/html; charset=utf-8")
        self.assertEqual(response["Cache-Control"], "no-cache")

    def test_the_entry_page_reports_what_the_content_policy_would_block(self):
        for path in ("/dashboard", "/index.html"):
            with self.subTest(path=path):
                policy = self.client.head(path)["Content-Security-Policy-Report-Only"]

                self.assertIn("default-src 'self'", policy)
                self.assertIn("frame-ancestors 'none'", policy)

    def test_a_route_whose_last_segment_contains_a_dot_is_still_a_route(self):
        response = self.client.get("/reset-password/header.payload.signature")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.content.decode(), INDEX_HTML)

    def test_backend_routes_are_never_answered_with_the_entry_page(self):
        for path in ("/auth/unknown", "/auth/password/unknown", "/users/unknown", "/internal/users/me", "/health/unknown", "/mcp/unknown", "/.well-known/oauth-protected-resource"):
            with self.subTest(path=path):
                response = self.client.get(path)

                self.assertEqual(response.status_code, 404)
                self.assertNotIn(b'id="root"', response.content)


class StaticFileTests(FrontendTestCase):
    def test_serves_the_built_assets(self):
        response = self.client.get("/assets/app.js")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(b"".join(response.streaming_content), b"console.log('okane')")
        self.assertIn("javascript", response["Content-Type"])

    def test_hashed_assets_are_kept_forever_and_the_other_files_are_not(self):
        hashed = self.client.head("/assets/app.js")
        named = self.client.head("/favicon.svg")

        self.assertIn("immutable", hashed["Cache-Control"])
        self.assertNotIn("immutable", named["Cache-Control"])

    def test_a_missing_file_is_not_answered_with_the_entry_page(self):
        response = self.client.get("/assets/missing.js")

        self.assertEqual(response.status_code, 404)
