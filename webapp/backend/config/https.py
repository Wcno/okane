"""Settings that follow from serving webapp over HTTPS.

HTTPS reaches webapp only through a reverse proxy that terminates TLS, sets
`X-Forwarded-Proto` and `X-Forwarded-For` and drops any value the client sent.
With HTTPS on, webapp trusts both: CSRF compares origins as `https://host`,
the session and CSRF cookies travel only over HTTPS, and the limits by origin
count by the forwarded address (users/client_ip.py).
"""


def https_settings(serves_https):
    return {
        "SECURE_PROXY_SSL_HEADER": ("HTTP_X_FORWARDED_PROTO", "https") if serves_https else None,
        "SESSION_COOKIE_SECURE": serves_https,
        "CSRF_COOKIE_SECURE": serves_https,
        # Browsers use only HTTPS with this host for a year.
        "SECURE_HSTS_SECONDS": 365 * 24 * 60 * 60 if serves_https else 0,
    }
