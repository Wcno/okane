import io
import logging
from unittest import mock

from django.test import Client, SimpleTestCase, override_settings


@override_settings(INTERNAL_SERVICE_KEY="expected-key")
class ServerErrorLogTests(SimpleTestCase):
    def test_an_unhandled_exception_leaves_its_traceback_on_the_console(self):
        console = io.StringIO()
        handler = next(iter(logging.getLogger("django.request").handlers), logging.StreamHandler())
        client = Client(raise_request_exception=False)
        with (
            mock.patch.object(handler, "stream", console),
            mock.patch("health.views.connection") as connection,
        ):
            connection.cursor.side_effect = RuntimeError("boom")
            response = client.get("/api/health")

        self.assertEqual(response.status_code, 500)
        self.assertIn("Traceback", console.getvalue())
        self.assertIn("RuntimeError: boom", console.getvalue())
