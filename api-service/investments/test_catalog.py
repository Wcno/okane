from io import StringIO
from decimal import Decimal
from datetime import timedelta
from django.core.management import call_command
from django.test import override_settings
from investments.models import Asset, QuotedPrice, ReferencePrice, InvestmentTransaction
from investments.tests import InvestmentApiTestCase, TODAY


@override_settings(QUOTES_PROVIDER="sample")
class CatalogTests(InvestmentApiTestCase):
    def lookup(self, text, kind="securities", user=1):
        body = self.call("GET", f"/api/investments/assets/search?q={text}&kind={kind}", user=user).json()
        self.assertEqual(body["catalog"], "sample")
        return [item["symbol"] for item in body["results"]]

    def test_search_and_private_asset(self):
        self.assertCountEqual(self.lookup("Alphabet"), ["GOOG", "GOOGL"])
        self.assertEqual(self.lookup("Ethereum", "crypto"), ["ETH/USD"])
        self.assertEqual(self.lookup("SOL"), [])
        self.assertEqual(self.lookup("NVDA"), ["NVDA"])
        url = "/api/investments/assets/manual"
        body = dict(symbol="pltr", name="Palantir", currency="USD", asset_type="Common Stock")
        created = self.call("POST", url, body)
        self.assertEqual(created.status_code, 201, created.content)
        self.assertEqual(self.lookup("pltr"), ["PLTR"])
        self.assertEqual(self.lookup("pltr", user=2), [])
        asset = Asset.objects.get(pk=created.json()["id"])
        self.assertEqual(self.trade("buy", self.investment_account(user=2), asset, "1", "2", user=2).status_code, 404)
        self.assertEqual(self.call("GET", f"/api/investments/assets/{asset.id}/price", user=2).status_code, 404)
        self.assertEqual(self.call("POST", url, body).status_code, 400)
        self.assertEqual(self.call("POST", url, dict(body, symbol="NVDA")).status_code, 400)

    def test_series_and_remap(self):
        self.lookup("NVDA")
        sample = Asset.objects.get(symbol="NVDA")
        account = self.investment_account()
        self.bought(account, sample, "5", "100", commission="1", date=(TODAY-timedelta(days=3)).isoformat())
        real = Asset.objects.create(provider="twelvedata", symbol="NVDA", market="XNGS",
                                    name="NVIDIA", asset_type="Common Stock", currency="USD")
        for asset in (sample, real):
            ReferencePrice.objects.create(user_id=1, asset=asset, date=TODAY-timedelta(days=2), value=Decimal("102"))
        for apply in (False, True, True):
            report = StringIO()
            call_command("remap_sample_assets", apply=apply, stdout=report)
            self.assertEqual(InvestmentTransaction.objects.get().asset, real if apply else sample)
        self.assertIn("changes=0", report.getvalue())
        self.assertEqual(ReferencePrice.objects.count(), 1)
        for offset, value in [(1, "110"), (0, "115")]:
            QuotedPrice.objects.create(asset=real, provider="twelvedata", verified=True,
                                       date=TODAY-timedelta(days=offset), value=Decimal(value))
        positions = self.positions(query="?kind=securities")
        self.assertEqual(positions["day_change"], "25.00")
        self.assertEqual(positions["results"][0]["cost"], "501.00")
        self.assertEqual(self.positions(query="?kind=crypto")["results"], [])
        url = "/api/investments/performance/series?kind=securities&range=MAX"
        result = self.call("GET", url).json()
        self.assertEqual(result["points"][-1]["value"], "575.00")
        self.assertEqual(len(result["marks"]), 1)
        self.assertEqual(result["purchases"][0]["gain"], "74.00")
        self.assertEqual(self.call("GET", url, user=2).json()["marks"], [])

    def test_short_ranges_and_consolidated_cash(self):
        broker = self.investment_account(opening_balance="1000.00")
        wallet = self.investment_account(name="Wallet", opening_balance="200.00")
        self.lookup("NVDA")
        self.lookup("ETH", "crypto")
        self.bought(broker, Asset.objects.get(symbol="NVDA"), "2", "100", commission="1")
        self.bought(wallet, Asset.objects.get(symbol="ETH/USD"), "0.01", "1000")
        base = "/api/investments/performance/series?kind="
        for kind, value in [("all", "1199.00"), ("securities", "200.00"), ("crypto", "10.00")]:
            for span, days in [("1D", 2), ("1W", 7)]:
                body = self.call("GET", f"{base}{kind}&range={span}").json()
                points = body["points"]
                self.assertEqual(len(points), days)
                self.assertEqual(points[0]["date"], (TODAY - timedelta(days=days - 1)).isoformat())
                self.assertEqual(points[-1]["date"], TODAY.isoformat())
                self.assertEqual(points[-1]["value"], value)
                if kind == "all":
                    self.assertEqual(points[0]["value"], "1200.00")
                    self.assertEqual(points[-1]["cash"], "989.00")
                    self.assertEqual(points[-1]["positions_value"], "210.00")
                    self.assertEqual(points[-1]["value"], self.call("GET", "/api/investments/dashboard").json()["value"])
        prior = (TODAY - timedelta(days=12)).isoformat()
        self.bought(broker, Asset.objects.get(symbol="NVDA"), "1", "90", date=prior)
        short = self.call("GET", base + "securities&range=1D").json()
        self.assertEqual(len(short["marks"]), 1)
        self.assertEqual([item["date"] for item in short["history"]], [prior, TODAY.isoformat()])
        scoped = f"{base}all&range=1D&account={broker['id']}"
        self.assertEqual(self.call("GET", scoped).json()["points"][-1]["value"], "1009.00")
        self.assertEqual(self.call("GET", scoped, user=2).status_code, 404)
        self.assertEqual(self.call("GET", base + "all&range=1H").status_code, 400)
