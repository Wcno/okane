from datetime import timedelta
from decimal import Decimal
from io import StringIO
from unittest.mock import patch

from django.core.management import CommandError, call_command
from django.test import override_settings

from investments import quotes
from investments.models import Asset, InvestmentTransaction, ReferencePrice
from investments.tests import InvestmentApiTestCase, TODAY


@override_settings(QUOTES_PROVIDER="twelvedata", TWELVE_DATA_API_KEY="test")
class ActivationTests(InvestmentApiTestCase):
    @patch("investments.management.commands.activate_market.time.sleep")
    @patch.object(quotes.TwelveDataQuotes, "closes")
    @patch.object(quotes.TwelveDataQuotes, "search")
    def test_only_exact_verified_matches_without_conflicts_move(self, search, closes, sleep):
        fields = dict(symbol="NVDA", market="XNGS", currency="USD", name="NVIDIA", asset_type="Common Stock")
        source = Asset.objects.create(provider="sample", **fields)
        target = Asset.objects.create(provider="twelvedata", **fields)
        for user in (1, 2):
            account = self.investment_account(user=user)
            self.bought(account, source, "2", "100", user=user)
        ReferencePrice.objects.create(asset=target, user_id=2, value=Decimal(99), date=TODAY)
        candidate = quotes.AssetCandidate(provider="twelvedata", **fields)
        search.return_value = [candidate, candidate]
        call_command("activate_market", stdout=StringIO())
        closes.assert_not_called()
        search.return_value = [candidate]
        closes.return_value = [quotes.Closing(Decimal("110"), TODAY)]
        call_command("activate_market", stdout=StringIO())
        self.assertEqual(InvestmentTransaction.objects.filter(asset=source).count(), 2)
        closes.return_value.append(quotes.Closing(Decimal("105"), TODAY - timedelta(days=1)))
        for _ in range(2):
            call_command("activate_market", stdout=StringIO())
        self.assertEqual(InvestmentTransaction.objects.get(user_id=1).asset, target)
        self.assertEqual(InvestmentTransaction.objects.get(user_id=2).asset, source)
        self.assertEqual(self.positions()["day_change"], "10.00")

    def test_crypto_dividend_is_rejected(self):
        asset = Asset.objects.create(provider="sample", symbol="BTC/USD", market="Binance",
                                     currency="USD", name="Bitcoin", asset_type="Digital Currency")
        account = self.investment_account()
        self.bought(account, asset, "1", "100")
        response = self.call("POST", "/api/investments/transactions/dividend",
                             {"account_id": account["id"], "asset_id": asset.id, "amount": "10"})
        self.assertEqual(response.status_code, 400)
        self.assertIn("asset_id", response.json().get("errors", response.json()))

    @patch.object(quotes.TwelveDataQuotes, "closes")
    def test_deploy_verifies_live_access_even_when_there_is_nothing_to_move(self, closes):
        closes.return_value = [quotes.Closing(Decimal("100"), TODAY)] * 2
        with self.assertRaises(CommandError):
            call_command("activate_market", verify_provider=True, stdout=StringIO())
        closes.return_value.append(quotes.Closing(Decimal("105"), TODAY - timedelta(days=1)))
        report = StringIO()
        call_command("activate_market", verify_provider=True, stdout=report)
        self.assertIn("Provider verified", report.getvalue())
        self.assertFalse(Asset.objects.exists())
