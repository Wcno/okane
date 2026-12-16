import datetime
from decimal import Decimal
from unittest import mock

from django.db import connection
from django.test.utils import CaptureQueriesContext

from accounts.models import Account
from dashboard.tests import DashboardApiTestCase
from expenses.models import Expense
from expenses.tests import TODAY
from incomes.models import Income
from investments.models import Asset, QuotedPrice
from investments.performance import portfolio_of
from investments.tests import PerformanceTestCase
from net_worth.history import history_of, net_worth_at

HISTORY = "/api/net-worth/history"
# Accounts, their Statements, trades, prices, Incomes, Expenses and today's reference closing.
QUERY_BUDGET = 40


class NetWorthApiTestCase(PerformanceTestCase, DashboardApiTestCase):
    def history(self, user=1):
        response = self.call("GET", HISTORY, user=user)
        self.assertEqual(response.status_code, 200, response.content)
        return response.json()

    def dividend(self, account, asset, amount, user=1, **fields):
        body = {"account_id": account["id"], "asset_id": asset.id, "amount": amount, **fields}
        return self.call("POST", "/api/investments/transactions/dividend", body, user=user)

    def months(self, user=1):
        return {period["month"]: period for period in self.history(user)["periods"]}

    def assert_reconciles(self, period):
        change = Decimal(period["net_worth"]) - Decimal(period["opening_net_worth"])
        parts = (
            Decimal(period["opening_balances_added"])
            + Decimal(period["net_savings"])
            + Decimal(period["return"])
        )
        self.assertEqual(change, parts, period)

    def assert_every_month_reconciles(self, user=1):
        for period in self.history(user)["periods"]:
            self.assert_reconciles(period)


class DecompositionTests(NetWorthApiTestCase):
    def test_a_gain_month_and_a_loss_month_split_into_incorporation_savings_and_return(self):
        checking = self.account(opening_balance="1000.00", opening_date="2026-10-01")
        broker = self.investment_account(opening_balance="1000.00", opening_date="2026-10-01")
        asset = self.asset()
        self.bought(broker, asset, "10", "50", date="2026-10-05")
        self.set_price(asset, "60", date="2026-10-31")
        self.income(checking, "200.00", date="2026-11-03")
        self.registered(checking, amount="50.00", date="2026-11-04")
        self.set_price(asset, "55", date="2026-11-10")

        months = self.months()

        october, november = months["2026-10"], months["2026-11"]
        self.assertEqual(october["opening_net_worth"], "0.00")
        self.assertEqual(october["opening_balances_added"], "2000.00")
        self.assertEqual(october["net_savings"], "0.00")
        self.assertEqual(october["return"], "100.00")
        self.assertEqual(october["net_worth"], "2100.00")
        self.assertEqual(november["opening_net_worth"], "2100.00")
        self.assertEqual(november["opening_balances_added"], "0.00")
        self.assertEqual(november["net_savings"], "150.00")
        self.assertEqual(november["return"], "-50.00")
        self.assertEqual(november["net_worth"], "2200.00")
        self.assert_every_month_reconciles()

    def test_the_period_declares_its_cuts_and_the_current_one_ends_today(self):
        self.account(opening_date="2026-10-01")

        months = self.months()

        self.assertEqual(months["2026-10"]["opening_cut"], "2026-09-30")
        self.assertEqual(months["2026-10"]["closing_cut"], "2026-10-31")
        self.assertEqual(months["2026-11"]["opening_cut"], "2026-10-31")
        self.assertEqual(months["2026-11"]["closing_cut"], "2026-11-16")
        self.assertEqual(self.history()["as_of"], "2026-11-16")

    def test_an_account_that_starts_mid_month_is_an_incorporation_and_not_savings_or_return(self):
        self.account(opening_balance="1000.00", opening_date="2026-10-01")
        self.account(name="Ahorro", type="savings", opening_balance="300.00", opening_date="2026-11-12")

        november = self.months()["2026-11"]

        self.assertEqual(november["opening_net_worth"], "1000.00")
        self.assertEqual(november["opening_balances_added"], "300.00")
        self.assertEqual(november["net_savings"], "0.00")
        self.assertEqual(november["return"], "0.00")
        self.assertEqual(november["net_worth"], "1300.00")

    def test_the_series_starts_in_the_month_of_the_first_account_even_before_first_use(self):
        checking = self.account(opening_balance="500.00", opening_date="2026-08-15")
        self.income(checking, "100.00", date="2026-08-20")

        months = self.months()

        self.assertEqual(list(months), ["2026-08", "2026-09", "2026-10", "2026-11"])
        self.assertEqual(months["2026-08"]["net_worth"], "600.00")
        self.assertEqual(months["2026-08"]["net_savings"], "100.00")
        self.assertEqual(months["2026-09"]["net_worth"], "600.00")

    def test_a_user_without_accounts_has_an_empty_series(self):
        self.assertEqual(self.history()["periods"], [])

    def test_a_user_sees_only_their_own_series(self):
        self.account(opening_balance="500.00", opening_date="2026-11-01", user=1)

        self.assertEqual(self.history(user=2)["periods"], [])

    def test_a_correction_to_a_past_record_changes_that_month_and_the_ones_after(self):
        checking = self.account(opening_balance="1000.00", opening_date="2026-10-01")
        expense = self.registered(checking, amount="40.00", date="2026-10-10")
        self.assertEqual(self.months()["2026-11"]["net_worth"], "960.00")

        response = self.call(
            "PUT",
            f"/api/expenses/{expense['id']}",
            {"account_id": checking["id"], "amount": "10.00", "category_id": expense["category_id"], "date": "2026-10-10"},
        )
        self.assertEqual(response.status_code, 200, response.content)

        months = self.months()
        self.assertEqual(months["2026-10"]["net_savings"], "-10.00")
        self.assertEqual(months["2026-11"]["opening_net_worth"], "990.00")
        self.assert_every_month_reconciles()

    def test_an_archived_account_keeps_its_contribution(self):
        checking = self.account(opening_balance="1000.00", opening_date="2026-10-01")
        self.registered(checking, amount="40.00", date="2026-10-10")
        before = self.months()

        self.archive(checking)

        self.assertEqual(self.months(), before)


class TransferTests(NetWorthApiTestCase):
    def test_a_transfer_does_not_change_the_net_worth_or_the_return(self):
        checking = self.account(opening_balance="1000.00", opening_date="2026-11-01")
        broker = self.investment_account(opening_balance="0.00", opening_date="2026-11-01")
        before = self.months()["2026-11"]

        self.transfer(checking, broker, "300.00", date="2026-11-08")

        after = self.months()["2026-11"]
        self.assertEqual(after["net_worth"], before["net_worth"])
        self.assertEqual(after["return"], "0.00")
        self.assertEqual(after["net_savings"], "0.00")
        self.assert_reconciles(after)

    def test_a_transfer_between_two_investment_accounts_cancels_in_the_portfolio(self):
        first = self.investment_account(name="Bróker A", opening_balance="500.00", opening_date="2026-11-01")
        second = self.investment_account(name="Bróker B", opening_balance="0.00", opening_date="2026-11-01")
        before = self.months()["2026-11"]

        self.transfer(first, second, "200.00", date="2026-11-08")

        after = self.months()["2026-11"]
        self.assertEqual(after["net_worth"], before["net_worth"])
        self.assertEqual(after["return"], "0.00")
        self.assert_reconciles(after)


class InvestmentIncomeTests(NetWorthApiTestCase):
    def test_commissions_lower_and_dividends_raise_the_return_of_the_period(self):
        broker = self.investment_account(opening_balance="1000.00", opening_date="2026-11-01")
        asset = self.asset()
        self.bought(broker, asset, "10", "50", date="2026-11-02", commission="5.00")
        self.set_price(asset, "50", date="2026-11-03")
        self.assertEqual(self.dividend(broker, asset, "20.00", date="2026-11-10").status_code, 201)

        november = self.months()["2026-11"]

        self.assertEqual(november["return"], "15.00")
        self.assertEqual(november["net_worth"], "1015.00")
        self.assert_reconciles(november)


class PriceTests(NetWorthApiTestCase):
    def test_a_missing_price_falls_back_to_the_last_transaction_and_is_flagged_as_an_estimate(self):
        broker = self.investment_account(opening_balance="1000.00", opening_date="2026-10-01")
        asset = self.asset()
        self.bought(broker, asset, "10", "50", date="2026-10-05")

        months = self.months()

        self.assertTrue(months["2026-10"]["estimated"])
        self.assertEqual(months["2026-10"]["net_worth"], "1000.00")
        self.assertNotEqual(months["2026-10"]["net_worth"], "500.00")

    def test_a_price_from_the_future_of_a_closing_is_never_used_and_a_known_price_clears_the_estimate(self):
        broker = self.investment_account(opening_balance="1000.00", opening_date="2026-10-01")
        asset = self.asset()
        self.bought(broker, asset, "10", "50", date="2026-10-05")
        self.set_price(asset, "80", date="2026-11-10")

        months = self.months()

        self.assertEqual(months["2026-10"]["net_worth"], "1000.00")
        self.assertTrue(months["2026-10"]["estimated"])
        self.assertEqual(months["2026-11"]["net_worth"], "1300.00")
        self.assertEqual(months["2026-11"]["return"], "300.00")
        self.assertFalse(months["2026-11"]["estimated"])  # its own close has a known price

        self.set_price(asset, "50", date="2026-10-31")
        months = self.months()
        self.assertFalse(months["2026-10"]["estimated"])
        self.assertFalse(months["2026-11"]["estimated"])


class PanelTests(NetWorthApiTestCase):
    def test_the_panel_net_worth_is_the_current_close_of_the_series(self):
        checking = self.account(opening_balance="1000.00", opening_date="2026-10-01")
        broker = self.investment_account(opening_balance="500.00", opening_date="2026-10-01")
        asset = self.asset()
        self.bought(broker, asset, "5", "40", date="2026-10-05")
        self.set_price(asset, "50", date="2026-11-02")
        self.income(checking, "100.00", date="2026-11-03")

        self.assertEqual(self.panel()["net_worth"], self.months()["2026-11"]["net_worth"])
        self.assertEqual(self.panel()["net_worth"], "1650.00")


def month_after(month):
    return (month.replace(day=28) + datetime.timedelta(days=4)).replace(day=1)


class ReferenceClosingsTestCase(NetWorthApiTestCase):
    """Every month of the series against the closings net_worth_at and portfolio_of compute alone."""

    def quote(self, asset, value, day, verified=True, provider=None):
        QuotedPrice.objects.create(
            asset=asset,
            value=Decimal(value),
            date=day,
            provider=provider or asset.provider,
            verified=verified,
        )

    def assert_matches_the_reference_closings(self, user=1):
        # The replay itself, not the one-closing-at-a-time recovery, produced the series.
        with self.assertNoLogs("net_worth.history", level="ERROR"):
            body = self.history(user)
        periods = body["periods"]
        self.assertEqual(body["as_of"], TODAY.isoformat())
        self.assertEqual(periods[-1]["closing_cut"], TODAY.isoformat())
        month = datetime.date.fromisoformat(f"{periods[0]['month']}-01")
        previous_close = None
        for period in periods:
            self.assertEqual(period["month"], f"{month.year:04d}-{month.month:02d}")
            opening_cut = datetime.date.fromisoformat(period["opening_cut"])
            closing_cut = datetime.date.fromisoformat(period["closing_cut"])
            self.assertEqual(closing_cut, min(TODAY, month_after(month) - datetime.timedelta(days=1)))
            self.assertEqual(opening_cut, month - datetime.timedelta(days=1))
            if previous_close is not None:
                self.assertEqual(period["opening_net_worth"], previous_close)
            previous_close = period["net_worth"]

            opening, closing = portfolio_of(user, opening_cut), portfolio_of(user, closing_cut)
            expected = {
                "opening_net_worth": str(net_worth_at(user, opening_cut)),
                "net_worth": str(net_worth_at(user, closing_cut)),
                "return": str(
                    Decimal(closing["return"]["amount"]) - Decimal(opening["return"]["amount"])
                ),
                "estimated": closing["estimated"],
                "net_savings": str(
                    sum(
                        Income.objects.filter(
                            user_id=user, date__gte=month, date__lte=closing_cut
                        ).values_list("amount", flat=True),
                        Decimal("0.00"),
                    )
                    - sum(
                        Expense.objects.filter(
                            user_id=user, date__gte=month, date__lte=closing_cut
                        ).values_list("amount", flat=True),
                        Decimal("0.00"),
                    )
                ),
            }
            self.assertEqual({key: period[key] for key in expected}, expected, period["month"])
            self.assert_reconciles(period)
            month = month_after(month)
        self.assertEqual(periods[-1]["net_worth"], str(net_worth_at(user, TODAY)))
        return periods


class EquivalenceTests(ReferenceClosingsTestCase):
    def test_every_month_of_a_mixed_multi_year_ledger_matches_the_reference_closings(self):
        checking = self.account(opening_balance="2000.00", opening_date="2024-01-15")
        first = self.investment_account(name="Bróker A", opening_balance="5000.00", opening_date="2024-02-01")
        second = self.investment_account(name="Bróker B", opening_balance="0.00", opening_date="2024-06-20")
        apple = self.asset()
        bitcoin = self.asset(symbol="BTC", market="CRYPTO", name="Bitcoin")
        legacy = self.asset(symbol="OLD", market="XNYS", name="Legacy Corp")
        euro = Asset.objects.create(provider="fake", market="XETR", symbol="SAP", name="SAP", currency="EUR")

        # Fractional purchases and sales of one Asset in two Accounts, a sale to zero and a new start.
        self.bought(first, apple, "1.5", "150.12345678", date="2024-02-05", commission="1.25")
        self.bought(first, apple, "0.33333333", "151", date="2024-03-29")
        self.sold(first, apple, "0.5", "160", date="2024-03-29", commission="0.75")
        self.transfer(checking, second, "800.00", date="2024-07-01")
        self.bought(second, apple, "2.125", "170.5", date="2024-07-02")
        self.bought(second, bitcoin, "0.01234567", "60000", date="2024-07-31")
        self.bought(first, legacy, "3", "20", date="2024-08-15")
        self.bought(first, euro, "2", "100", date="2024-08-16")
        self.sold(first, apple, "1.33333333", "180", date="2024-10-10")
        self.transfer(first, second, "250.00", date="2024-10-31")
        self.bought(first, apple, "0.75", "175", date="2025-01-02")
        self.sold(second, bitcoin, "0.00234567", "90000", date="2025-03-31", commission="2.00")
        self.transfer(second, checking, "120.00", date="2025-04-15")
        self.assertEqual(self.dividend(second, apple, "3.17", date="2025-05-30").status_code, 201)
        self.assertEqual(self.dividend(first, legacy, "1.11", date="2025-06-01").status_code, 201)
        self.sold(second, apple, "2.125", "200", date="2025-12-31")
        self.bought(second, apple, "1", "210", date="2026-02-27")

        # Prices: verified closes, the User's own prices, a tie on the same day, a legacy
        # unverified close, a close in another currency and one from another provider.
        self.quote(apple, "155", datetime.date(2024, 2, 29))
        self.quote(apple, "158.5", datetime.date(2024, 4, 30))
        self.set_price(apple, "157", date="2024-04-30")
        self.quote(apple, "190.25", datetime.date(2024, 12, 31))
        self.set_price(apple, "199.99", date="2025-06-15")
        self.quote(apple, "205.01", datetime.date(2025, 9, 30))
        self.quote(apple, "220", datetime.date(2026, 11, 13))
        self.set_price(bitcoin, "65000.5", date="2024-08-31")
        self.set_price(bitcoin, "88000", date="2025-03-31")
        self.quote(legacy, "40", datetime.date(2024, 9, 30), verified=False)
        self.quote(euro, "500", datetime.date(2024, 9, 30))
        self.quote(bitcoin, "1", datetime.date(2025, 1, 31), provider="sample")

        # Ordinary money and a Savings Account that starts mid-history.
        savings = self.account(name="Ahorro", type="savings", opening_balance="300.00", opening_date="2025-03-10")
        for index, day in enumerate(["2024-01-20", "2024-05-10", "2024-11-30", "2025-03-10", "2026-01-31", "2026-11-16"]):
            self.income(checking, f"{900 + index}.10", date=day)
            self.registered(checking, amount=f"{100 + index}.45", date=day)
        self.income(savings, "50.00", date="2025-04-01")
        self.transfer(checking, savings, "75.00", date="2025-08-31")

        # Another User with prices and trades on the same Assets changes nothing here.
        other = self.investment_account(user=2, name="Bróker", opening_balance="9000.00", opening_date="2024-03-01")
        self.bought(other, apple, "4", "100", user=2, date="2024-03-04")
        self.set_price(apple, "1", user=2, date="2024-04-30")
        self.set_price(bitcoin, "1", user=2, date="2025-03-31")

        periods = self.assert_matches_the_reference_closings(user=1)
        self.assertEqual(periods[0]["month"], "2024-01")
        self.assertEqual(len(periods), 35)
        self.assertTrue(any(period["estimated"] for period in periods))
        self.assertTrue(any(not period["estimated"] for period in periods))
        self.assert_matches_the_reference_closings(user=2)

    def test_a_trade_and_prices_dated_on_a_closing_day_count_in_that_closing(self):
        broker = self.investment_account(opening_balance="1000.00", opening_date="2026-09-01")
        asset = self.asset()
        self.bought(broker, asset, "2", "100", date="2026-09-30")
        self.quote(asset, "120", datetime.date(2026, 10, 31))
        self.set_price(asset, "110", date="2026-10-31")

        months = {period["month"]: period for period in self.assert_matches_the_reference_closings()}

        self.assertEqual(months["2026-09"]["net_worth"], "1000.00")
        self.assertTrue(months["2026-09"]["estimated"])
        # The User's own price wins a tie with the verified close.
        self.assertEqual(months["2026-10"]["net_worth"], "1020.00")
        self.assertFalse(months["2026-10"]["estimated"])


class RecoveryTests(ReferenceClosingsTestCase):
    def test_a_replay_that_disagrees_with_todays_reference_closing_is_replaced(self):
        checking = self.account(opening_balance="1000.00", opening_date="2026-09-01")
        broker = self.investment_account(opening_balance="500.00", opening_date="2026-09-01")
        self.transfer(checking, broker, "200.00", date="2026-10-05")
        expected = self.history()["periods"]

        # As if a new kind of Statement line moved the Net Contribution without the replay knowing.
        with mock.patch("net_worth.history.CONTRIBUTION_KINDS", frozenset({"opening"})):
            with self.assertLogs("net_worth.history", level="ERROR"):
                recovered = self.history()["periods"]

        self.assertEqual(recovered, expected)


class QueryCountTests(ReferenceClosingsTestCase):
    def build_history(self, user, first_month):
        day = first_month.isoformat()
        checking = self.account(user=user, opening_balance="3000.00", opening_date=day)
        first = self.investment_account(user=user, name="Bróker A", opening_balance="100000.00", opening_date=day)
        second = self.investment_account(user=user, name="Bróker B", opening_balance="0.00", opening_date=day)
        asset = Asset.objects.get_or_create(provider="fake", market="XNAS", symbol="AAPL", defaults={"name": "Apple", "currency": "USD"})[0]
        month, index = first_month, 0
        while month <= TODAY:
            day = month.replace(day=15)
            self.income(checking, "1000.00", user=user, date=day.isoformat())
            self.registered(checking, user=user, amount="400.00", date=day.isoformat())
            if index % 3 == 0:
                self.bought(first, asset, "1.5", "100", user=user, date=day.isoformat())
            if index % 6 == 3:
                self.sold(first, asset, "0.5", "110", user=user, date=day.isoformat(), commission="1.00")
            if index % 4 == 1:
                self.transfer(checking, second, "300.00", user=user, date=day.isoformat())
                self.bought(second, asset, "0.25", "105", user=user, date=day.isoformat())
            if index % 6 == 5:
                self.set_price(asset, f"{120 + index}", user=user, date=day.isoformat())
            QuotedPrice.objects.update_or_create(
                asset=asset, date=month_after(month) - datetime.timedelta(days=1),
                defaults={"value": Decimal(110 + index), "provider": "fake", "verified": True},
            )
            month, index = month_after(month), index + 1

    def test_the_number_of_queries_does_not_grow_with_the_years(self):
        self.build_history(user=1, first_month=datetime.date(2025, 11, 1))
        self.build_history(user=3, first_month=datetime.date(2019, 1, 1))

        with CaptureQueriesContext(connection) as one_year:
            history_of(1)
        with CaptureQueriesContext(connection) as eight_years:
            body = history_of(3)

        self.assertEqual(len(body["periods"]), 95)
        self.assertEqual(len(eight_years), len(one_year))
        self.assertLessEqual(len(eight_years), QUERY_BUDGET)
        self.assert_matches_the_reference_closings(user=3)


class EarliestDateTests(ReferenceClosingsTestCase):
    def test_an_account_opened_in_january_of_year_one_starts_from_zero(self):
        Account.objects.create(
            user_id=1,
            name="Cuenta antigua",
            type=Account.Type.SAVINGS,
            opening_balance=Decimal("100.00"),
            opening_date=datetime.date.min,
        )
        checking = self.account(opening_balance="50.00", opening_date="2026-10-01")
        self.income(checking, "25.00", date="2026-11-02")

        with self.assertNoLogs("net_worth.history", level="ERROR"):
            periods = self.history()["periods"]

        first = periods[0]
        self.assertEqual(first["month"], "0001-01")
        self.assertEqual(first["opening_cut"], "0001-01-01")
        self.assertEqual(first["closing_cut"], "0001-01-31")
        self.assertEqual(first["opening_net_worth"], "0.00")
        self.assertEqual(first["opening_balances_added"], "100.00")
        self.assertEqual(first["net_worth"], "100.00")
        self.assertEqual(periods[1]["opening_cut"], "0001-01-31")
        self.assertEqual(len(periods), 2025 * 12 + 11)
        self.assertEqual(periods[-1]["net_worth"], str(net_worth_at(1, TODAY)))
        self.assertEqual(periods[-1]["net_worth"], "175.00")
        for period in periods:
            self.assert_reconciles(period)
