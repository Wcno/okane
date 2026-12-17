"""The quotes service that finds Assets (docs/spec.md, "Activos, Posiciones y precios").

The adapter is the only code that talks to the provider; tests replace
`provider()`. Provider choice and terms: docs/adr/0006-asset-search-provider.md.
"""

import datetime
import http.client
import json
import re
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from decimal import Decimal, InvalidOperation
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from accounts import clock
from investments.models import QuoteQuota

TWELVE_DATA = "twelvedata"
PROVIDER_TIMEOUT_SECONDS = 5
# Free plan (ADR 0006): 8 credits per minute and 800 per day; a closing price costs 1 credit.
CREDITS_PER_MINUTE = 8
CREDITS_PER_DAY = 800
RATE_LIMIT_CODE = 429
MIC_CODE = re.compile(r"^[A-Z]{4}$")
DIGITAL_CURRENCY = "Digital Currency"
NEW_YORK = "America/New_York"
US_MARKETS = {"XNYS", "XNAS", "XNGS", "XNMS", "XNCM", "ARCX", "XASE", "BATS", "NYSE", "NASDAQ"}
ONE_DAY = datetime.timedelta(days=1)


class QuotesUnavailable(Exception):
    """The provider did not answer usefully: no key, no network, a limit or a bad reply."""


class QuotesRateLimited(QuotesUnavailable):
    """The provider's per-minute or per-day credits ran out; asking again now only wastes them."""


class QuotaReserved(QuotesRateLimited):
    """The local budget refused this request before it reached the network."""


class AccessDenied(QuotesUnavailable):
    """A credential or permission error should stop the current batch."""


@transaction.atomic
def reserve_credit():
    """Only lock for the reservation, never for I/O. Twelve Data resets on whole UTC minutes and days."""
    minute = timezone.now().replace(second=0, microsecond=0)
    quota, _ = QuoteQuota.objects.select_for_update().get_or_create(
        provider=TWELVE_DATA, defaults={"minute": minute}
    )
    if quota.minute.date() != minute.date():
        quota.day_used = 0
    if quota.minute != minute:
        quota.minute_used = 0
    if quota.minute_used >= CREDITS_PER_MINUTE or quota.day_used >= CREDITS_PER_DAY:
        raise QuotaReserved
    quota.minute = minute
    quota.minute_used += 1
    quota.day_used += 1
    quota.save()
    return minute


def check_status(code, minute):
    if str(code) == str(RATE_LIMIT_CODE):
        QuoteQuota.objects.filter(provider=TWELVE_DATA, minute=minute).update(minute_used=CREDITS_PER_MINUTE)
        raise QuotesRateLimited from None
    if str(code) in ("401", "403"):
        raise AccessDenied from None


def completed_day(asset, now, exchange_zone=None):
    """Latest possible completed bar. Only known US venues can use the current exchange day."""
    if asset.asset_type == DIGITAL_CURRENCY:
        return min(clock.today(), now.astimezone(datetime.UTC).date() - ONE_DAY)
    if asset.market in US_MARKETS and exchange_zone in (None, NEW_YORK):
        local = now.astimezone(ZoneInfo(NEW_YORK))
        day = local.date() if local.time() >= datetime.time(16, 30) else local.date() - ONE_DAY
        day = min(day, clock.today())
        while day.weekday() >= 5:
            day -= ONE_DAY
        return day
    # For the scheduler, use a conservative target until we have market metadata.
    zone = exchange_zone or "America/Panama"
    try:
        return min(clock.today(), now.astimezone(ZoneInfo(zone)).date() - ONE_DAY)
    except (ZoneInfoNotFoundError, ValueError, TypeError):
        raise QuotesUnavailable from None


@dataclass(frozen=True)
class Closing:
    """The last closing price the provider knows for an Asset, with the day it belongs to."""

    value: Decimal
    date: datetime.date


@dataclass(frozen=True)
class AssetCandidate:
    provider: str
    market: str
    symbol: str
    name: str
    asset_type: str
    currency: str


class TwelveDataQuotes:
    def __init__(self, api_key):
        self.api_key = api_key

    def _request(self, endpoint, **params):
        minute = reserve_credit()
        query = urllib.parse.urlencode({**params, "apikey": self.api_key})
        url = f"https://api.twelvedata.com/{endpoint}?{query}"
        try:
            with urllib.request.urlopen(url, timeout=PROVIDER_TIMEOUT_SECONDS) as response:
                body = json.load(response, parse_float=Decimal)
            if not isinstance(body, dict):
                raise QuotesUnavailable
            check_status(body.get("code"), minute)
            if body.get("status") == "error":
                raise QuotesUnavailable
            return body
        except urllib.error.HTTPError as error:
            check_status(error.code, minute)
            raise QuotesUnavailable from None
        except (OSError, http.client.HTTPException, ValueError, InvalidOperation):
            # Network errors may include the URL with the credential.
            raise QuotesUnavailable from None

    def search(self, query):
        rows = self._request("symbol_search", symbol=query, outputsize=20).get("data")
        if not isinstance(rows, list):
            raise QuotesUnavailable
        results = []
        for row in rows:
            if isinstance(row, dict) and (candidate := self._candidate(row)) is not None:
                results.append(candidate)
        if rows and not results:
            raise QuotesUnavailable
        return results

    def latest_close(self, asset):
        return self.closes(asset, 2)[0]

    def closes(self, asset, size):
        """Validate a whole series before admitting individual closes."""
        if not self.supports(asset):
            raise QuotesUnavailable
        crypto = asset.asset_type == DIGITAL_CURRENCY
        field = "mic_code" if not crypto and MIC_CODE.fullmatch(asset.market) else "exchange"
        body = self._request(
            "time_series", symbol=asset.symbol, interval="1day", outputsize=size,
            **{field: asset.market},
        )
        meta = body.get("meta")
        rows = body.get("values")
        if not isinstance(meta, dict) or not isinstance(rows, list):
            raise QuotesUnavailable
        if (meta.get("symbol") != asset.symbol or meta.get(field) != asset.market
                or meta.get("interval") != "1day"):
            raise QuotesUnavailable
        if crypto:
            if (meta.get("currency_quote") not in ("US Dollar", "USD")
                    or meta.get("type") != DIGITAL_CURRENCY):
                raise QuotesUnavailable
        elif (
            meta.get("currency") != "USD"
            or not isinstance(meta.get("exchange_timezone"), str)
            or not meta["exchange_timezone"]
        ):
            raise QuotesUnavailable
        cutoff = completed_day(asset, timezone.now(), meta.get("exchange_timezone"))
        try:
            candidates = []
            for row in rows:
                day = datetime.date.fromisoformat(row["datetime"])
                if day <= cutoff and (asset.market not in US_MARKETS or day.weekday() < 5):
                    candidates.append(Closing(value=Decimal(str(row["close"])), date=day))
            if candidates:
                return sorted(candidates, key=lambda item: item.date, reverse=True)
        except (ValueError, KeyError, TypeError, InvalidOperation):
            raise QuotesUnavailable from None
        raise QuotesUnavailable

    @staticmethod
    def supports(asset):
        return (
            asset.provider == TWELVE_DATA
            and asset.currency == "USD"
            and asset.market != "DIGITAL_CURRENCY"
            and (asset.asset_type != DIGITAL_CURRENCY or asset.symbol.endswith("/USD"))
        )

    @staticmethod
    def _candidate(row):
        # DIGITAL_CURRENCY is a shared placeholder, not a market identifier.
        symbol = row.get("symbol")
        name = row.get("instrument_name") or symbol
        kind = row.get("instrument_type") or ""
        market = row.get("mic_code")
        if kind == DIGITAL_CURRENCY or market == "DIGITAL_CURRENCY" or not market:
            market = row.get("exchange")
        currency = row.get("currency") or ""
        for value, limit in ((market, 30), (symbol, 30), (name, 160), (kind, 60), (currency, 10)):
            if not isinstance(value, str) or len(value) > limit or "\x00" in value:
                return None
        if not market.strip() or not symbol.strip() or not name.strip():
            return None
        if kind == DIGITAL_CURRENCY and not currency and symbol.endswith("/USD"):
            currency = "USD"
        return AssetCandidate(TWELVE_DATA, market, symbol, name, kind, currency)


SAMPLE_CATALOG = (
    AssetCandidate("sample", "XNGS", "NVDA", "NVIDIA Corp", "Common Stock", "USD"),
    AssetCandidate("sample", "XNGS", "GOOG", "Alphabet Inc Class C", "Common Stock", "USD"),
    AssetCandidate("sample", "XNGS", "GOOGL", "Alphabet Inc Class A", "Common Stock", "USD"),
    AssetCandidate("sample", "XNGS", "AMZN", "Amazon.com Inc", "Common Stock", "USD"),
    AssetCandidate("sample", "XNGS", "META", "Meta Platforms Inc", "Common Stock", "USD"),
    AssetCandidate("sample", "XNGS", "TSLA", "Tesla Inc", "Common Stock", "USD"),
    AssetCandidate("sample", "XNGS", "NFLX", "Netflix Inc", "Common Stock", "USD"),
    AssetCandidate("sample", "XNGS", "AMD", "Advanced Micro Devices Inc", "Common Stock", "USD"),
    AssetCandidate("sample", "XNYS", "JPM", "JPMorgan Chase & Co", "Common Stock", "USD"),
    AssetCandidate("sample", "XNYS", "KO", "Coca-Cola Co", "Common Stock", "USD"),
    AssetCandidate("sample", "ARCX", "SPY", "SPDR S&P 500 ETF Trust", "ETF", "USD"),
    AssetCandidate("sample", "ARCX", "IVV", "iShares Core S&P 500 ETF", "ETF", "USD"),
    AssetCandidate("sample", "ARCX", "VTI", "Vanguard Total Stock Market ETF", "ETF", "USD"),
    AssetCandidate("sample", "XNMS", "QQQ", "Invesco QQQ Trust", "ETF", "USD"),
    AssetCandidate("sample", "XNMS", "IBIT", "iShares Bitcoin Trust ETF", "ETF", "USD"),
    AssetCandidate("sample", "Binance", "ETH/USD", "Ethereum", "Digital Currency", "USD"),
    AssetCandidate("sample", "Binance", "SOL/USD", "Solana", "Digital Currency", "USD"),
    AssetCandidate("sample", "Binance", "XRP/USD", "XRP", "Digital Currency", "USD"),
    AssetCandidate("sample", "Binance", "USDC/USD", "USD Coin", "Digital Currency", "USD"),
    AssetCandidate("sample", "XNAS", "AAPL", "Apple Inc", "Common Stock", "USD"),
    AssetCandidate("sample", "XNAS", "MSFT", "Microsoft Corp", "Common Stock", "USD"),
    AssetCandidate("sample", "ARCX", "VOO", "Vanguard S&P 500 ETF", "ETF", "USD"),
    AssetCandidate("sample", "XNYS", "SHOP", "Shopify Inc (Nueva York)", "Common Stock", "USD"),
    AssetCandidate("sample", "XTSE", "SHOP", "Shopify Inc (Toronto)", "Common Stock", "CAD"),
    AssetCandidate("sample", "Binance", "BTC/USD", "Bitcoin", "Digital Currency", "USD"),
)


class SampleQuotes:
    """Offline catalog only. Synthetic prices must never change a portfolio."""

    @staticmethod
    def supports(asset):
        return False

    def search(self, query):
        needle = query.casefold()
        return [
            asset
            for asset in SAMPLE_CATALOG
            if needle in asset.symbol.casefold() or needle in asset.name.casefold()
        ]


def provider():
    """The configured quotes service, or None when there is none to ask."""
    api_key = settings.TWELVE_DATA_API_KEY.strip()
    source = settings.QUOTES_PROVIDER
    if source == "sample" or (source == "auto" and not api_key):
        return SampleQuotes()
    if source in ("auto", TWELVE_DATA) and api_key:
        return TwelveDataQuotes(api_key)
    return None
