import datetime

from django.db import connection
from django.db.migrations.executor import MigrationExecutor
from django.test import TransactionTestCase, tag

BEFORE = [("incomes", "0001_initial")]
AFTER = [("incomes", "0002_income_income_source")]


def migrate(targets):
    executor = MigrationExecutor(connection)
    executor.migrate(targets)
    executor = MigrationExecutor(connection)
    return executor.loader.project_state(targets).apps


@tag("database")
class IncomeSourceMigrationTests(TransactionTestCase):
    """Incomes recorded before Income Sources existed stay without one."""

    def tearDown(self):
        migrate(MigrationExecutor(connection).loader.graph.leaf_nodes())
        super().tearDown()

    def test_existing_incomes_are_left_without_a_source_and_no_catalog_is_made(self):
        old = migrate(BEFORE)
        day = datetime.date(2026, 11, 2)
        for user_id in (1, 2):
            account = old.get_model("accounts", "Account").objects.create(
                user_id=user_id, name="Cuenta", type="spending", opening_balance=0, opening_date=day
            )
            old.get_model("incomes", "Income").objects.create(
                user_id=user_id, account=account, amount=100, date=day
            )

        new = migrate(AFTER)

        incomes = new.get_model("incomes", "Income").objects.all()
        self.assertEqual(incomes.count(), 2)
        self.assertTrue(all(income.income_source_id is None for income in incomes))
        self.assertEqual(new.get_model("income_sources", "IncomeSource").objects.count(), 0)
        self.assertEqual(new.get_model("income_sources", "InitialSourceCatalogCopy").objects.count(), 0)
