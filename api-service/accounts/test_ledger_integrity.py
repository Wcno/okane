"""Every surface that shows money agrees with the ledger after real changes.

Each scenario records through the public API and then reads the same figures
from the Accounts list, the Statement, the Panel, the Budgets, the Movements
view and the Patrimonio series, so a rule that drifts in one of them fails here.
"""

from decimal import Decimal

from dashboard.tests import DashboardApiTestCase


class LedgerIntegrityTestCase(DashboardApiTestCase):
    def ok(self, method, path, data=None, status=200):
        response = self.call(method, path, data)
        self.assertEqual(response.status_code, status, response.content)
        return response.json() if response.content else None

    def balances(self):
        return {item["id"]: item["balance"] for item in self.ok("GET", "/api/accounts")["results"]}

    def statement_end(self, account):
        lines = self.ok("GET", f"/api/accounts/{account['id']}/statement?order=desc&page_size=1")
        return lines["results"][0]["balance"]

    def statement_records(self, account):
        lines = self.ok("GET", f"/api/accounts/{account['id']}/statement")["results"]
        return [(line["kind"], line["record_id"]) for line in lines]

    def periods(self):
        return {period["month"]: period for period in self.ok("GET", "/api/net-worth/history")["periods"]}

    def expense(self, account, amount, date, category_id=None):
        body = {
            "amount": amount,
            "account_id": account["id"],
            "category_id": category_id or self.FOOD,
            "date": date,
        }
        return self.ok("POST", "/api/expenses", body, status=201)

    def edit_expense(self, expense, **changes):
        body = {
            "amount": expense["amount"],
            "account_id": expense["account_id"],
            "category_id": expense["category_id"],
            "date": expense["date"],
            **changes,
        }
        return self.ok("PUT", f"/api/expenses/{expense['id']}", body)

    def transfer(self, source, destination, amount, date):
        body = {
            "amount": amount,
            "source_account_id": source["id"],
            "destination_account_id": destination["id"],
            "date": date,
        }
        return self.ok("POST", "/api/transfers", body, status=201)

    def assert_reconciles(self, period):
        change = Decimal(period["net_worth"]) - Decimal(period["opening_net_worth"])
        parts = (
            Decimal(period["opening_balances_added"])
            + Decimal(period["net_savings"])
            + Decimal(period["return"])
        )
        self.assertEqual(change, parts, period)

    def assert_statements_end_at_the_balances(self, *accounts):
        balances = self.balances()
        for account in accounts:
            self.assertEqual(self.statement_end(account), balances[account["id"]], account["name"])


class OneMonthAgreesEverywhereTests(LedgerIntegrityTestCase):
    def test_incomes_expenses_transfers_and_a_reservation_agree_on_every_surface(self):
        checking = self.account(opening_balance="1000.00")
        card = self.account(name="Tarjeta", opening_balance="-150.00")
        savings = self.account(name="Ahorro", type="savings", opening_balance="500.00")
        self.income(checking, "2000.00", date="2026-11-05")
        self.expense(checking, "300.00", "2026-11-10")
        self.expense(card, "45.50", "2026-11-12")
        self.expense(savings, "20.00", "2026-11-14")
        self.transfer(checking, savings, "400.00", "2026-11-15")
        self.rule(checking, amount="100.00", day_of_month=20)

        # 1000 + 2000 - 300 - 400; -150 - 45.50; 500 - 20 + 400.
        balances = self.balances()
        self.assertEqual(balances[checking["id"]], "2300.00")
        self.assertEqual(balances[card["id"]], "-195.50")
        self.assertEqual(balances[savings["id"]], "880.00")
        self.assert_statements_end_at_the_balances(checking, card, savings)

        panel = self.panel()
        self.assertEqual(panel["spending_balance"], "2104.50")
        self.assertEqual(panel["committed"], "100.00")
        self.assertEqual(panel["available"], "2004.50")
        self.assertEqual(panel["income"], "2000.00")
        self.assertEqual(panel["expenses"], "365.50")
        self.assertEqual(panel["net_savings"], "1634.50")
        self.assertEqual(panel["net_worth"], "2984.50")
        self.assertEqual(
            {item["id"]: item["balance"] for item in panel["accounts"]}, balances
        )

        november = self.periods()["2026-11"]
        self.assertEqual(november["opening_net_worth"], "0.00")
        self.assertEqual(november["opening_balances_added"], "1350.00")
        self.assertEqual(november["net_savings"], "1634.50")
        self.assertEqual(november["return"], "0.00")
        self.assertEqual(november["net_worth"], panel["net_worth"])
        self.assert_reconciles(november)

        food = self.row(self.FOOD)
        self.assertEqual(food["spent"], "365.50")
        self.assertEqual(self.row(self.UTILITIES)["committed"], "100.00")

        # Five records, the Transfer once, and no row for the pending reservation.
        movements = self.ok("GET", "/api/movements")
        self.assertEqual(movements["total"], 5)
        self.assertEqual(
            sorted(item["type"] for item in movements["results"]),
            ["expense", "expense", "expense", "income", "transfer"],
        )


class MovingAnExpenseTests(LedgerIntegrityTestCase):
    def test_moving_an_expense_to_savings_frees_the_available_but_still_subtracts_from_income(self):
        checking = self.account(opening_balance="1000.00")
        savings = self.account(name="Ahorro", type="savings", opening_balance="500.00")
        self.income(checking, "800.00", date="2026-11-05")
        expense = self.expense(checking, "200.00", "2026-11-10")
        before = self.panel()
        self.assertEqual(before["available"], "1600.00")
        self.assertEqual(before["net_savings"], "600.00")

        self.edit_expense(expense, account_id=savings["id"])

        balances = self.balances()
        self.assertEqual(balances[checking["id"]], "1800.00")
        self.assertEqual(balances[savings["id"]], "300.00")
        panel = self.panel()
        self.assertEqual(panel["available"], "1800.00")
        # Where the money left from does not change what was earned and spent.
        self.assertEqual(panel["expenses"], "200.00")
        self.assertEqual(panel["net_savings"], "600.00")
        self.assertEqual(panel["net_worth"], before["net_worth"])
        self.assertNotIn(("expense", expense["id"]), self.statement_records(checking))
        self.assertIn(("expense", expense["id"]), self.statement_records(savings))
        self.assert_statements_end_at_the_balances(checking, savings)

    def test_moving_an_expense_into_last_month_moves_its_budget_and_net_savings_but_not_the_balance(self):
        self.set_today("2026-12-03")
        checking = self.account(opening_balance="1000.00")
        self.income(checking, "500.00", date="2026-11-05")
        self.budget(amount="300.00", month="2026-11")
        expense = self.expense(checking, "80.00", "2026-12-01")
        self.assertEqual(self.panel()["expenses"], "80.00")
        self.assertEqual(self.row(self.FOOD, month="2026-12")["spent"], "80.00")

        self.edit_expense(expense, date="2026-11-30")

        self.assertEqual(self.balances()[checking["id"]], "1420.00")
        panel = self.panel()
        self.assertEqual(panel["expenses"], "0.00")
        self.assertEqual(panel["net_savings"], "0.00")
        self.assertEqual(panel["available"], "1420.00")
        self.assertEqual(self.row(self.FOOD, month="2026-12")["spent"], "0.00")
        november_food = self.row(self.FOOD, month="2026-11")
        self.assertEqual(november_food["spent"], "80.00")
        self.assertEqual(november_food["remaining"], "220.00")

        periods = self.periods()
        # The last day of the month closes November; December opens from it.
        self.assertEqual(periods["2026-11"]["net_savings"], "420.00")
        self.assertEqual(periods["2026-11"]["net_worth"], "1420.00")
        self.assertEqual(periods["2026-12"]["opening_net_worth"], "1420.00")
        self.assertEqual(periods["2026-12"]["net_savings"], "0.00")
        for period in periods.values():
            self.assert_reconciles(period)

    def test_editing_and_deleting_an_income_changes_what_expenses_are_subtracted_from(self):
        checking = self.account(opening_balance="0.00")
        income = self.call(
            "POST", "/api/incomes",
            {"account_id": checking["id"], "amount": "1000.00", "date": "2026-11-02"},
        ).json()
        self.expense(checking, "250.00", "2026-11-03")
        self.assertEqual(self.panel()["net_savings"], "750.00")

        body = {"account_id": checking["id"], "amount": "200.00", "date": "2026-11-02"}
        self.ok("PUT", f"/api/incomes/{income['id']}", body)

        panel = self.panel()
        self.assertEqual(panel["available"], "-50.00")
        self.assertEqual(panel["net_savings"], "-50.00")
        self.assertEqual(self.periods()["2026-11"]["net_savings"], "-50.00")

        self.ok("DELETE", f"/api/incomes/{income['id']}", status=204)

        panel = self.panel()
        self.assertEqual(panel["income"], "0.00")
        self.assertEqual(panel["available"], "-250.00")
        self.assertEqual(panel["net_savings"], "-250.00")
        self.assertEqual(panel["net_worth"], "-250.00")
        self.assert_statements_end_at_the_balances(checking)


class RecurringPaymentCountsOnceTests(LedgerIntegrityTestCase):
    def test_a_reservation_paid_late_from_savings_is_subtracted_once_from_each_figure(self):
        checking = self.account(opening_balance="1000.00")
        savings = self.account(name="Ahorro", type="savings", opening_balance="500.00")
        self.budget(amount="300.00", category_id=self.UTILITIES, month="2026-11")
        november = self.rule(checking, amount="100.00", day_of_month=10)["occurrences"][0]
        self.assertEqual(self.panel()["available"], "900.00")

        self.set_today("2026-12-16")
        panel = self.panel()
        # November's overdue reservation carries over and December's adds to it.
        self.assertEqual(panel["committed"], "200.00")
        self.assertEqual(panel["available"], "800.00")
        self.assertEqual(len(panel["overdue"]), 2)

        response = self.confirm(
            november, {"amount": "120.00", "account_id": savings["id"], "date": "2026-12-16"}
        )
        self.assertEqual(response.status_code, 200, response.content)

        balances = self.balances()
        self.assertEqual(balances[checking["id"]], "1000.00")
        self.assertEqual(balances[savings["id"]], "380.00")
        panel = self.panel()
        self.assertEqual(panel["committed"], "100.00")
        self.assertEqual(panel["available"], "900.00")
        self.assertEqual(panel["expenses"], "120.00")
        self.assertEqual(panel["net_savings"], "-120.00")
        self.assertEqual(panel["net_worth"], "1380.00")
        # November keeps its cutoff; December has the payment and its own reservation.
        self.assertEqual(self.row(self.UTILITIES, month="2026-11")["remaining"], "200.00")
        december = self.row(self.UTILITIES, month="2026-12")
        self.assertEqual((december["spent"], december["committed"]), ("120.00", "100.00"))
        self.assertEqual(december["carried_over"], "0.00")
        self.assertEqual(december["remaining"], "80.00")
        periods = self.periods()
        self.assertEqual(periods["2026-11"]["net_savings"], "0.00")
        self.assertEqual(periods["2026-12"]["net_savings"], "-120.00")
        self.assert_statements_end_at_the_balances(checking, savings)

        # A second identical confirmation registers nothing more.
        self.confirm(november, {"amount": "120.00", "account_id": savings["id"], "date": "2026-12-16"})
        self.assertEqual(self.panel()["expenses"], "120.00")


class ArchivedAccountTests(LedgerIntegrityTestCase):
    def test_an_archived_account_keeps_its_money_on_every_surface_and_its_history_can_be_corrected(self):
        checking = self.account(opening_balance="1000.00")
        old = self.account(name="Antigua", opening_balance="500.00")
        expense = self.expense(old, "60.00", "2026-11-04")
        self.archive(old)

        balances = self.balances()
        self.assertEqual(balances[old["id"]], "440.00")
        panel = self.panel()
        self.assertEqual(panel["net_worth"], "1440.00")
        self.assertEqual(panel["spending_balance"], "1440.00")
        archived = next(item for item in panel["accounts"] if item["id"] == old["id"])
        self.assertTrue(archived["archived"])
        self.assertEqual(self.periods()["2026-11"]["net_worth"], "1440.00")

        self.edit_expense(expense, amount="10.00")

        self.assertEqual(self.balances()[old["id"]], "490.00")
        panel = self.panel()
        self.assertEqual(panel["net_worth"], "1490.00")
        self.assertEqual(panel["net_savings"], "-10.00")
        self.assert_statements_end_at_the_balances(checking, old)
        rejected = self.register(old, amount="5.00")
        self.assertEqual(rejected.status_code, 400, rejected.content)
