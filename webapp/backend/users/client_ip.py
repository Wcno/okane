"""The address of the client, which the limits by origin count by (docs/contratos.md)."""

import ipaddress

from django.conf import settings


def client_ip(request):
    """Return the client's address as the reverse proxy saw it, or the connection's own.

    Behind the proxy every connection comes from the proxy itself. Its header is
    trusted only under the setting that already declares it (config/https.py):
    without a proxy, a client could write any address there.
    """
    if settings.SECURE_PROXY_SSL_HEADER:
        # The last address is the one the proxy added; earlier ones are the client's claim.
        seen = request.headers.get("X-Forwarded-For", "").rpartition(",")[2].strip()
        try:
            return str(ipaddress.ip_address(seen))
        except ValueError:
            pass
    return request.META["REMOTE_ADDR"]
