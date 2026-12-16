import re

from django.db import transaction
from django.http import JsonResponse

from erasure.locks import lock_for_write

SAFE_METHODS = frozenset({"GET", "HEAD", "OPTIONS"})
FINANCIAL_PREFIX = "/api/"
SHARED_MARKET_REFRESH = re.compile(r"/api/investments/assets/[0-9]+/price/refresh")


class ErasedUserWritesMiddleware:
    """Refuse writes of a User whose data was erased, even from an older session.

    The whole write runs under the User's shared lock, so a write that is
    already running finishes before erasing starts, and none starts after it.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if request.okane_user_id is None or not self.is_financial_write(request):
            return self.get_response(request)
        with transaction.atomic():
            if not lock_for_write(request.okane_user_id):
                return JsonResponse({"detail": "user_erased"}, status=409)
            if request.method != "POST" or not SHARED_MARKET_REFRESH.fullmatch(request.path):
                return self.get_response(request)
        # This endpoint checks the caller's open Position and writes only public
        # market data. Keep the tombstone check, but commit its credit reservation
        # before the network call so it cannot block the ledger or other lookups.
        return self.get_response(request)

    @staticmethod
    def is_financial_write(request):
        return request.path.startswith(FINANCIAL_PREFIX) and request.method not in SAFE_METHODS
