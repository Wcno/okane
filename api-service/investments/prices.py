"""Refreshing the quoted closing prices of the Assets people hold (ticket #23).

The prices are public, so each Asset is asked once per run whatever the number of
Users holding it, and a manual Reference Price stays the User's own. The provider's
credits are limited (ADR 0006), so the run spaces its requests and stops when the
provider says they are spent. When the service fails, the stored prices stay: the
last known one keeps being used, with its date.
"""

import logging
import time
from dataclasses import dataclass
from datetime import timedelta
from decimal import ROUND_HALF_UP, Decimal

from django.db.models import Case, F, Max, Q, Sum, When
from django.utils import timezone

from accounts import clock
from investments import quotes
from investments.models import Asset, InvestmentTransaction, QuotedPrice

logger = logging.getLogger(__name__)

SECONDS_BETWEEN_REQUESTS = 60 / quotes.CREDITS_PER_MINUTE
REFRESH_INTERVAL = timedelta(minutes=15)
BACKGROUND_RETRY = timedelta(hours=4)
PRICE_UNIT = Decimal("0.00000001")
PRICE_LIMIT = Decimal("1000000000000")


@dataclass
class RefreshReport:
    updated: int = 0
    skipped: int = 0
    failed: int = 0
    rate_limited: bool = False


def held_assets(user_id=None):
    """Positions cannot go short, so a positive net unit count means someone still holds it."""
    trades = InvestmentTransaction.objects.filter(date__lte=clock.today()).exclude(
        type=InvestmentTransaction.Type.DIVIDEND
    )
    if user_id is not None:
        trades = trades.filter(user_id=user_id)
    signed_units = Case(
        When(type=InvestmentTransaction.Type.SELL, then=-F("units")), default=F("units")
    )
    ids = trades.order_by().values("asset_id").annotate(units_left=Sum(signed_units)).filter(
        units_left__gt=0
    ).values("asset_id")
    return Asset.objects.filter(id__in=ids).order_by("id")


def market_prices():
    """Never use legacy demo closes or treat another currency as dollars."""
    return QuotedPrice.objects.filter(
        verified=True, provider=F("asset__provider"), asset__currency="USD"
    ).exclude(provider="sample")


def close_current(asset, date, now):
    return date is not None and date >= quotes.completed_day(asset, now)


def refresh_asset(asset, service, *, scheduled=False):
    """Reserve a lookup atomically so concurrent clicks cannot spend the same credit twice."""
    if service is None or not service.supports(asset):
        return "unsupported"
    now = timezone.now()
    latest = market_prices().filter(asset=asset, date__lte=clock.today()).aggregate(day=Max("date"))
    if close_current(asset, latest["day"], now):
        return "current"
    claimed = Asset.objects.filter(pk=asset.pk).filter(
        Q(last_quote_attempt_at__isnull=True) | Q(last_quote_attempt_at__lte=now - REFRESH_INTERVAL)
    ).update(last_quote_attempt_at=now)
    if not claimed:
        return "recent"
    try:
        if isinstance(service, quotes.TwelveDataQuotes):
            bars = service.closes(asset, 260 if latest["day"] is None else 2)
            saved = store_series(asset, bars, clock.today())
            return "updated" if bars[0].date in saved else "unavailable"
        else:
            closing = service.latest_close(asset)
    except quotes.QuotaReserved:
        # No credit was spent. A click in the next minute can still succeed.
        Asset.objects.filter(pk=asset.pk, last_quote_attempt_at=now).update(last_quote_attempt_at=None)
        return "rate_limited"
    except quotes.QuotesRateLimited:
        logger.warning("The quotes service limit is spent; stopping this run.")
        return "rate_limited"
    except quotes.AccessDenied:
        logger.warning("The quotes service rejected access. Check the configured credentials and permissions.")
        return "denied" if scheduled else "unavailable"
    except quotes.QuotesUnavailable:
        logger.warning("No closing price for asset %s; keeping its last known one.", asset.id)
        return "unavailable"
    return "updated" if store(asset, closing, clock.today()) else "unavailable"


def refresh_prices(service=None, sleep=time.sleep, max_requests=quotes.CREDITS_PER_DAY):
    """Catch new completed sessions independently of the time this worker started."""
    report = RefreshReport()
    service = service or quotes.provider()
    if service is None or isinstance(service, quotes.SampleQuotes):
        return report
    requests = 0
    assets = held_assets()
    last_days = dict(
        market_prices()
        .filter(asset__in=assets, date__lte=clock.today())
        .values("asset_id")
        .annotate(day=Max("date"))
        .values_list("asset_id", "day")
    )
    for asset in assets:
        now = timezone.now()
        last_attempt = asset.last_quote_attempt_at
        # Retry delays also cover holidays. A new session becoming eligible bypasses
        # the longer background delay, while the atomic click cooldown still applies.
        waiting = (
            last_attempt is not None
            and last_attempt > now - BACKGROUND_RETRY
            and quotes.completed_day(asset, last_attempt) == quotes.completed_day(asset, now)
        )
        if not service.supports(asset) or close_current(asset, last_days.get(asset.pk), now) or waiting:
            report.skipped += 1
            continue
        if requests >= max_requests:
            break
        if requests:
            sleep(SECONDS_BETWEEN_REQUESTS)
        result = refresh_asset(asset, service, scheduled=True)
        if result in ("recent", "current"):
            report.skipped += 1
            continue
        requests += 1
        if result == "rate_limited":
            report.rate_limited = True
            break
        if result != "updated":
            report.failed += 1
            if result == "denied":
                break
            continue
        report.updated += 1
    return report


def normalized_price(asset, closing, today):
    """Round once to the stored precision, including the two out-of-range rounding edges."""
    value = closing.value
    if value.is_finite() and 0 < value < PRICE_LIMIT:
        value = value.quantize(PRICE_UNIT, rounding=ROUND_HALF_UP)
    if (
        closing.date > today
        or not value.is_finite()
        or not PRICE_UNIT <= value < PRICE_LIMIT
        or asset.provider == "sample"
        or asset.currency != "USD"
    ):
        logger.warning("Ignoring an unusable closing price for asset %s.", asset.id)
        return None
    return QuotedPrice(asset=asset, date=closing.date, value=value, provider=asset.provider, verified=True)


def store_series(asset, bars, today):
    """Validate and upsert a batch in a single transaction, including repeated dates."""
    prices = {bar.date: row for bar in bars if (row := normalized_price(asset, bar, today)) is not None}
    QuotedPrice.objects.bulk_create(
        list(prices.values()), batch_size=500, update_conflicts=True,
        unique_fields=["asset", "date"], update_fields=["value", "provider", "verified", "fetched_at"],
    )
    return prices.keys()


def store(asset, closing, today):
    return bool(store_series(asset, [closing], today))
