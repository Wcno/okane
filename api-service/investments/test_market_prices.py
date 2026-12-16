import datetime
import io
import json
import urllib.error
from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal
from threading import Barrier
from unittest import mock

from django.db import connection, connections
from django.test import TransactionTestCase, override_settings, tag
from django.utils import timezone

from accounts.models import Account
from investments import quotes
from investments.models import Asset, InvestmentTransaction, QuotedPrice
from investments.prices import held_assets, refresh_asset, refresh_prices, store
from investments.tests import PerformanceTestCase, closing


def reply(body):
    payload = io.BytesIO(json.dumps(body).encode())
    return mock.patch("urllib.request.urlopen", return_value=payload)


def series(**metadata):
    return {
        "meta": {
            "symbol": "AAPL", "currency": "USD", "mic_code": "XNGS",
            "interval": "1day", "exchange": "NASDAQ", "exchange_timezone": "America/New_York", **metadata,
        },
        "values": [{"datetime": "2026-11-16", "close": "123.45"}],
    }


class PortfolioIntegrityTests(PerformanceTestCase):
    def test_fractional_values_reconcile_across_accounts_distribution_and_net_worth(self):
        asset = self.asset()
        for name in ("Primera", "Segunda"):
            broker = self.investment_account(name=name, opening_balance="100.00")
            self.bought(broker, asset, "1", "10")
        self.set_price(asset, "10.004")

        portfolio = self.read("dashboard")
        self.assertEqual(portfolio["positions_value"], "20.00")
        self.assertEqual(portfolio["distribution"][0]["value"], "20.00")
        self.assertEqual(self.positions()["results"][0]["value"], "20.00")
        self.assertEqual(self.read("performance")["positions"][0]["gain"], "0.00")
        panel = self.call("GET", "/api/dashboard").json()
        self.assertEqual(panel["net_worth"], "200.00")
        self.assertEqual(panel["investments"], {"cash": "180.00", "positions_value": "20.00", "estimated": False})

    def test_a_period_needs_a_representable_opening_cut(self):
        response = self.call("GET", "/api/investments/performance?from=0001-01-01")
        self.assert_rejected(response, "from")


@override_settings(QUOTES_PROVIDER="twelvedata", TWELVE_DATA_API_KEY="test-only")
class MarketPriceTests(PerformanceTestCase):
    def setUp(self):
        super().setUp()
        self.broker = self.investment_account(opening_balance="1000.00")
        self.asset_held = Asset.objects.create(
            provider="twelvedata", market="XNGS", symbol="AAPL", name="Apple", currency="USD"
        )
        self.bought(self.broker, self.asset_held, "2", "100", date="2026-11-03")
        self.path = f"/api/investments/assets/{self.asset_held.pk}/price/refresh"

    def refresh(self, **kwargs):
        response = self.call("POST", self.path, **kwargs)
        self.assertEqual(response.status_code, 200, response.content)
        return response.json()["status"]

    def test_a_dated_market_close_updates_value_and_is_shared_without_overwriting_manual_prices(self):
        other = self.investment_account(user=2)
        self.bought(other, self.asset_held, "1", "90", user=2)
        self.set_price(self.asset_held, "130")
        with reply(series()) as request:
            self.assertEqual(self.refresh(), "updated")
            self.assertEqual(self.refresh(user=2), "current")
            request.assert_called_once()

        mine = self.positions()["results"][0]
        self.assertTrue(mine["can_refresh"])
        self.assertEqual(mine["price"]["source"], "manual")
        self.assertEqual(mine["value"], "260.00")
        self.assertEqual(mine["market_close"], {
            "price": "123.45000000", "value": "246.90", "date": "2026-11-16", "provider": "twelvedata",
        })
        self.assertEqual(self.read("dashboard", user=2)["positions_value"], "123.45")
        self.assertIsNone(self.positions(query="?as_of=2026-11-15")["results"][0]["market_close"])
        self.assertEqual(self.call("GET", "/api/dashboard", user=2).json()["net_worth"], "1033.45")

    def test_a_stranger_or_a_former_holder_cannot_request_a_quote(self):
        with mock.patch("urllib.request.urlopen") as request:
            self.assertEqual(self.call("POST", self.path, user=2).status_code, 404)
            self.sold(self.broker, self.asset_held, "2", "100")
            self.assertEqual(self.call("POST", self.path).status_code, 404)
            self.assertEqual(refresh_prices().updated, 0)
            request.assert_not_called()

    def test_an_outage_and_a_spent_limit_keep_the_last_known_value_and_cool_down(self):
        old = QuotedPrice.objects.create(
            provider="twelvedata", asset=self.asset_held, date="2026-11-13", value="122", verified=True
        )
        QuotedPrice.objects.filter(pk=old.pk).update(fetched_at=timezone.now() - datetime.timedelta(days=2))
        with reply({"status": "error", "code": 429}) as request:
            self.assertEqual(self.refresh(), "rate_limited")
            self.assertEqual(self.refresh(), "recent")
            request.assert_called_once()
        with mock.patch("django.utils.timezone.now", return_value=timezone.now() + datetime.timedelta(minutes=16)):
            with mock.patch("urllib.request.urlopen", side_effect=TimeoutError()):
                self.assertEqual(self.refresh(), "unavailable")
        self.assertEqual(self.positions()["results"][0]["value"], "244.00")

    @override_settings(QUOTES_PROVIDER="sample")
    def test_sample_mode_cannot_write_a_real_assets_quote_or_use_an_old_sample_price(self):
        self.asset_held.market = "XNAS"
        self.asset_held.save()
        sample = Asset.objects.create(
            provider="sample", market="XNAS", symbol="AAPL", name="Apple", currency="USD"
        )
        self.bought(self.broker, sample, "1", "90")
        QuotedPrice.objects.create(provider="sample", asset=sample, date="2026-11-16", value="190.25")
        self.assertEqual(refresh_prices(sleep=lambda _: None).updated, 0)
        self.assertEqual(self.refresh(), "unsupported")
        self.assertFalse(self.asset_held.quoted_prices.exists())
        for position in self.positions()["results"]:
            self.assertFalse(position["can_refresh"])
            self.assertIsNone(position["market_close"])
            self.assertEqual(position["price"]["source"], "last_transaction")
        direct = self.call("GET", f"/api/investments/assets/{sample.pk}/price").json()
        self.assertEqual(direct["price"]["source"], "last_transaction")

    def test_wrong_symbol_market_currency_or_interval_cannot_reprice_a_holding(self):
        service = quotes.provider()
        for field, value in (("symbol", "MSFT"), ("mic_code", "XTSE"), ("currency", "CAD"), ("interval", "1min")):
            with self.subTest(field=field), reply(series(**{field: value})):
                with self.assertRaises(quotes.QuotesUnavailable):
                    service.latest_close(self.asset_held)

    def test_unrepresentable_closings_do_not_abort_the_run(self):
        service = mock.Mock(spec=["latest_close", "supports"])
        service.supports.return_value = True
        for value in ("NaN", "Infinity", "1E-9", "1E+12"):
            service.latest_close.return_value = closing(value)
            with self.subTest(value=value):
                Asset.objects.update(last_quote_attempt_at=None)
                report = refresh_prices(service=service)
                self.assertEqual(report.failed, 1)
                self.assertFalse(QuotedPrice.objects.exists())

    def test_a_bad_search_row_does_not_hide_a_valid_usd_result_or_crash_the_search(self):
        good = {"symbol": "AAPL", "mic_code": "XNGS", "instrument_name": "Apple", "currency": "USD"}
        with reply({"data": [None, {}, {**good, "symbol": "A" * 80}, good]}):
            body = self.call("GET", "/api/investments/assets/search?q=aapl").json()
        self.assertTrue(body["provider_available"])
        self.assertEqual([item["id"] for item in body["results"]], [self.asset_held.id])

    def test_a_valid_market_match_ranks_before_an_offline_listing_of_the_same_symbol(self):
        Asset.objects.create(provider="sample", market="XNAS", symbol="AAPL", name="Apple", currency="USD")
        with reply({"data": []}):
            body = self.call("GET", "/api/investments/assets/search?q=AAPL").json()
        self.assertEqual(body["results"][0]["id"], self.asset_held.id)

    def test_an_unverified_legacy_quote_cannot_change_the_value_even_with_a_matching_provider(self):
        QuotedPrice.objects.create(provider="twelvedata", asset=self.asset_held, date="2026-11-16", value="190.25")
        self.assertIsNone(self.positions()["results"][0]["market_close"])
        self.assertEqual(self.read("dashboard")["positions_value"], "200.00")
        self.assertEqual(self.call("GET", "/api/dashboard").json()["investments"], {
            "cash": "800.00", "positions_value": "200.00", "estimated": True,
        })
        self.assertTrue(self.asset_held.quoted_prices.exists())

    def test_an_up_to_date_quote_avoids_another_request_after_the_cooldown(self):
        with reply(series()) as request:
            self.assertEqual(self.refresh(), "updated")
            Asset.objects.update(last_quote_attempt_at=None)
            self.assertEqual(self.refresh(), "current")
            self.assertEqual(refresh_prices().skipped, 1)
            request.assert_called_once()
        self.assertTrue(self.positions()["results"][0]["close_current"])

    def test_failed_manual_lookup_also_reserves_the_scheduled_slot(self):
        with mock.patch("urllib.request.urlopen", side_effect=TimeoutError()) as request:
            self.assertEqual(self.refresh(), "unavailable")
            self.assertEqual(refresh_prices().skipped, 1)
            request.assert_called_once()

    def test_intraday_lookup_does_not_block_a_later_background_close(self):
        market_open = datetime.datetime.fromisoformat("2026-11-16T20:00:00+00:00")
        body = series()
        body["values"].append({"datetime": "2026-11-13", "close": "100"})
        with mock.patch("django.utils.timezone.now", return_value=market_open), reply(body):
            self.assertEqual(self.refresh(), "updated")
        self.assertEqual(self.asset_held.quoted_prices.get().date.isoformat(), "2026-11-13")
        market_closed = market_open + datetime.timedelta(hours=2)
        with mock.patch("django.utils.timezone.now", return_value=market_closed), reply(series()):
            self.assertEqual(refresh_prices().updated, 1)
        self.assertEqual(self.read("dashboard")["positions_value"], "246.90")

    def test_only_present_units_count_even_when_one_account_closed_its_position(self):
        other = self.investment_account(name="Otra")
        self.bought(other, self.asset_held, "3", "100")
        self.sold(self.broker, self.asset_held, "2", "100")
        self.assertEqual(list(held_assets(1)), [self.asset_held])
        InvestmentTransaction.objects.filter(account_id=other["id"]).update(date="2026-11-17")
        self.assertFalse(held_assets().exists())

    def test_prices_with_extra_decimals_are_rounded_and_never_overflow_or_round_to_zero(self):
        today = datetime.date(2026, 11, 16)
        for value in ("999999999999.999999995", "0.000000004", "1e1000", "sNaN"):
            self.assertFalse(store(self.asset_held, closing(value), today))
        self.assertTrue(store(self.asset_held, closing("0.000000015"), today))
        self.assertEqual(self.asset_held.quoted_prices.get().value, Decimal("0.00000002"))

    def test_a_provider_limit_pauses_other_assets_and_search_across_clients(self):
        second = Asset.objects.create(provider="twelvedata", market="XNGS", symbol="MSFT", currency="USD")
        self.bought(self.broker, second, "1", "100")
        with reply({"code": "429", "status": "error"}) as request:
            self.assertEqual(self.refresh(), "rate_limited")
            self.assertTrue(refresh_prices(sleep=lambda _: None).rate_limited)
            self.assertFalse(self.call("GET", "/api/investments/assets/search?q=AAPL").json()["provider_available"])
            request.assert_called_once()

    def test_a_rejected_key_stops_this_run_instead_of_retrying_each_instrument(self):
        second = Asset.objects.create(provider="twelvedata", market="XNGS", symbol="MSFT", currency="USD")
        self.bought(self.broker, second, "1", "100")
        denied = urllib.error.HTTPError("https://example.com/", 401, "Unauthorized", {}, None)
        with mock.patch("urllib.request.urlopen", side_effect=denied) as request:
            self.assertEqual(refresh_prices(sleep=lambda _: None).failed, 1)
            request.assert_called_once()

    def test_search_and_prices_share_utc_minute_and_daily_credits(self):
        now = datetime.datetime.fromisoformat("2026-11-16T23:58:29+00:00")
        with mock.patch.object(quotes, "CREDITS_PER_MINUTE", 1), mock.patch.object(quotes, "CREDITS_PER_DAY", 2):
            with mock.patch("django.utils.timezone.now", return_value=now), reply({"data": []}) as request:
                self.assertEqual(quotes.provider().search("AAPL"), [])
                self.assertEqual(self.refresh(), "rate_limited")
                request.assert_called_once()
            with mock.patch("django.utils.timezone.now", return_value=now + datetime.timedelta(minutes=1)), reply(series()):
                self.assertEqual(self.refresh(), "updated")
            with mock.patch("django.utils.timezone.now", return_value=now + datetime.timedelta(minutes=2)), reply({"data": []}):
                self.assertEqual(quotes.provider().search("AAPL"), [])


class MarketSessionTests(PerformanceTestCase):
    def setUp(self):
        super().setUp()
        self.asset_held = Asset(provider="twelvedata", market="XNGS", symbol="AAPL", currency="USD")
        self.service = quotes.TwelveDataQuotes("test-only")

    def read_close(self, when, body):
        instant = datetime.datetime.fromisoformat(when)
        with mock.patch("django.utils.timezone.now", return_value=instant), reply(body):
            return self.service.latest_close(self.asset_held)

    def test_new_york_daily_bar_waits_for_the_close_in_summer_and_winter_and_skips_weekends(self):
        for day, previous, hour in (("2026-11-16", "2026-11-13", 21), ("2026-06-15", "2026-06-12", 20)):
            body = series()
            body["values"] = [{"datetime": day, "close": "123"}, {"datetime": previous, "close": "100"}]
            with self.subTest(day=day):
                self.assertEqual(self.read_close(f"{day}T{hour}:29:00+00:00", body), closing("100", previous))
                self.assertEqual(self.read_close(f"{day}T{hour}:30:00+00:00", body), closing("123", day))
        body["values"] = [{"datetime": "2026-06-13", "close": "456"}, {"datetime": "2026-06-12", "close": "100"}]
        self.assertEqual(self.read_close("2026-06-14T23:00:00+00:00", body), closing("100", "2026-06-12"))

    def test_an_unknown_timezone_or_unfinished_session_cannot_supply_a_close(self):
        self.asset_held.market = "XLON"
        for zone in ("Invalid/City", None, "Europe/London"):
            with self.subTest(zone=zone), self.assertRaises(quotes.QuotesUnavailable):
                self.read_close("2026-11-16T14:00:00+00:00", series(mic_code="XLON", exchange_timezone=zone))
        body = series(mic_code="XLON", exchange_timezone="Europe/London")
        self.assertEqual(self.read_close("2026-11-17T01:00:00+00:00", body), closing("123.45", "2026-11-16"))

    def test_crypto_uses_utc_completed_days_and_the_exchange_name(self):
        self.asset_held = Asset(provider="twelvedata", market="Binance", symbol="BTC/USD",
                                asset_type="Digital Currency", currency="USD")
        body = series(symbol="BTC/USD", exchange="Binance", mic_code="DIGITAL_CURRENCY",
                      type="Digital Currency", currency_quote="US Dollar")
        body["values"].append({"datetime": "2026-11-15", "close": "99"})
        self.assertEqual(self.read_close("2026-11-16T23:59:59+00:00", body), closing("99", "2026-11-15"))
        instant = datetime.datetime.fromisoformat("2026-11-17T00:00:00+00:00")
        with mock.patch("django.utils.timezone.now", return_value=instant), reply(body) as request:
            self.assertEqual(self.service.latest_close(self.asset_held), closing("123.45", "2026-11-16"))
            self.assertIn("exchange=Binance", request.call_args.args[0])
            self.assertNotIn("mic_code=", request.call_args.args[0])
        body["meta"]["currency_quote"] = "Tether"
        with reply(body), self.assertRaises(quotes.QuotesUnavailable):
            self.service.latest_close(self.asset_held)
        self.asset_held.symbol = "BTC/USDT"
        self.assertFalse(self.service.supports(self.asset_held))


@tag("database")
class ConcurrentRefreshTests(TransactionTestCase):
    @override_settings(INTERNAL_SERVICE_KEY="test-service", QUOTES_PROVIDER="twelvedata", TWELVE_DATA_API_KEY="test-only")
    def test_the_public_quote_does_not_hold_ledger_or_credit_locks_over_the_network(self):
        account = Account.objects.create(
            user_id=1, name="Broker", type="investment", opening_date="2026-11-01", opening_balance=100
        )
        asset = Asset.objects.create(provider="twelvedata", market="XNGS", symbol="AAPL", currency="USD")
        InvestmentTransaction.objects.create(
            user_id=1, account=account, asset=asset, units=1, unit_price=10, cash_amount=10,
            type="buy", date="2026-11-13",
        )
        headers = {"X-Okane-Service-Key": "test-service", "X-Okane-User-Id": "1"}
        path = f"/api/investments/assets/{asset.pk}/price/refresh"

        def fetch(*args, **kwargs):
            self.assertFalse(connection.in_atomic_block)
            return io.BytesIO(json.dumps(series()).encode())

        with mock.patch("urllib.request.urlopen", side_effect=fetch) as provider:
            response = self.client.post(path, "{}", content_type="application/json", headers=headers)
            self.assertEqual(response.json(), {"status": "updated"})
            self.client.delete("/internal/users/me", headers=headers)
            self.assertEqual(self.client.post(path, "{}", content_type="application/json", headers=headers).status_code, 409)
            provider.assert_called_once()

    def test_two_workers_can_only_spend_one_credit_for_the_same_asset(self):
        asset = Asset.objects.create(provider="twelvedata", market="XNGS", symbol="AAPL", currency="USD")
        service = quotes.TwelveDataQuotes("test-only")
        start = Barrier(2, timeout=10)

        def refresh():
            try:
                start.wait()
                return refresh_asset(asset, service)
            finally:
                connections.close_all()

        with mock.patch.object(service, "latest_close", return_value=closing("100")) as lookup:
            with ThreadPoolExecutor(max_workers=2) as pool:
                outcomes = list(pool.map(lambda _: refresh(), range(2)))
            self.assertCountEqual(outcomes, ["updated", "recent"])
            lookup.assert_called_once()
