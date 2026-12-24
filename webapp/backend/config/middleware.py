# What the built frontend needs and nothing else. React writes inline style
# attributes; the entry page has no inline scripts.
CONTENT_SECURITY_POLICY = "; ".join(
    (
        "default-src 'self'",
        "img-src 'self' data:",
        "style-src 'self' 'unsafe-inline'",
        "frame-ancestors 'none'",
        "base-uri 'none'",
    )
)


class ContentSecurityPolicyMiddleware:
    """Send the policy in report-only mode: the browser console names what it would block.

    To enforce it, rename the header to `Content-Security-Policy`.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        response.headers["Content-Security-Policy-Report-Only"] = CONTENT_SECURITY_POLICY
        return response
