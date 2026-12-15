import json
from decimal import Decimal

from incomes.tests import IncomeApiTestCase
from income_sources.models import IncomeSource, InitialSourceCatalogCopy

SOURCES = "/api/income-sources"
INITIAL = [
    ("salary", "Salario"),
    ("freelance", "Trabajo independiente"),
    ("interest", "Intereses"),
    ("other", "Otros ingresos"),
]


class IncomeSourceApiTestCase(IncomeApiTestCase):
    def listed(self, user=1, month=None):
        path = SOURCES if month is None else f"{SOURCES}?month={month}"
        response = self.call("GET", path, user=user)
        self.assertEqual(response.status_code, 200, response.content)
        return response.json()

    def initial(self, key, user=1):
        return next(item for item in self.listed(user=user)["results"] if item["key"] == key)

    def create_source(self, user=1, name="Alquiler de cuarto"):
        return self.call("POST", SOURCES, {"name": name}, user=user)

    def source(self, user=1, name="Alquiler de cuarto"):
        response = self.create_source(user=user, name=name)
        self.assertEqual(response.status_code, 201, response.content)
        return response.json()

    def archive_source(self, source, user=1):
        return self.call("POST", f"{SOURCES}/{source['id']}/archive", user=user)

    def remove_source(self, source, user=1):
        return self.call("DELETE", f"{SOURCES}/{source['id']}", user=user)

    def edit_income(self, income, user=1, **fields):
        body = {
            "amount": income["amount"],
            "account_id": income["account_id"],
            "date": income["date"],
            "income_source_id": income["income_source_id"],
            **fields,
        }
        return self.call("PUT", f"/api/incomes/{income['id']}", body, user=user)


class InitialCatalogTests(IncomeSourceApiTestCase):
    def test_a_user_starts_with_their_own_copy_of_the_four_initial_sources(self):
        first = self.listed(user=1)["results"]
        second = self.listed(user=2)["results"]

        self.assertEqual([(item["key"], item["name"]) for item in first], INITIAL)
        self.assertEqual([(item["key"], item["name"]) for item in second], INITIAL)
        self.assertTrue({item["id"] for item in first}.isdisjoint(item["id"] for item in second))
        self.assertTrue(all(item["archived_at"] is None and not item["has_records"] for item in first))

    def test_deleting_every_source_does_not_bring_the_catalog_back(self):
        for item in self.listed()["results"]:
            self.assertEqual(self.remove_source(item).status_code, 204)

        self.assertEqual(self.listed()["results"], [])
        self.assertEqual(IncomeSource.objects.filter(user_id=1).count(), 0)


class ManageSourcesTests(IncomeSourceApiTestCase):
    def test_a_created_source_has_no_key_and_can_be_renamed(self):
        created = self.source(name="  Alquiler   de cuarto ")

        self.assertEqual((created["name"], created["key"]), ("Alquiler de cuarto", None))
        self.assertEqual(created["month_total"], "0.00")
        renamed = self.call("PUT", f"{SOURCES}/{created['id']}", {"name": "Airbnb"})
        self.assertEqual(renamed.status_code, 200, renamed.content)
        self.assertEqual(renamed.json()["name"], "Airbnb")
        self.assertEqual(self.call("GET", f"{SOURCES}/{created['id']}").json()["name"], "Airbnb")

    def test_an_initial_source_can_be_renamed_and_keeps_its_key(self):
        salary = self.initial("salary")

        response = self.call("PUT", f"{SOURCES}/{salary['id']}", {"name": "Sueldo"})

        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual((response.json()["name"], response.json()["key"]), ("Sueldo", "salary"))

    def test_the_name_is_required_text_of_up_to_40_characters(self):
        for name in ("", "   ", None, 5, "x" * 41):
            with self.subTest(name=name):
                self.assert_rejected(self.call("POST", SOURCES, {"name": name}), "name")
        self.assertEqual(self.create_source(name="x" * 40).status_code, 201)

    def test_names_are_unique_among_the_active_sources_regardless_of_case(self):
        self.assert_rejected(self.create_source(name="salario"), "name")
        mine = self.source(name="Propinas")
        self.assert_rejected(self.call("PUT", f"{SOURCES}/{mine['id']}", {"name": "INTERESES"}), "name")
        # Renaming to its own name, and another User's twin, are both fine.
        self.assertEqual(self.call("PUT", f"{SOURCES}/{mine['id']}", {"name": "propinas"}).status_code, 200)
        self.assertEqual(self.create_source(user=2, name="Propinas").status_code, 201)

    def test_an_archived_name_can_be_used_again(self):
        old = self.source(name="Beca")
        self.assertEqual(self.archive_source(old).status_code, 200)

        self.assertEqual(self.create_source(name="beca").status_code, 201)

    def test_another_users_source_is_not_found(self):
        theirs = self.source(user=2)

        for method, path, body in (
            ("GET", f"{SOURCES}/{theirs['id']}", None),
            ("PUT", f"{SOURCES}/{theirs['id']}", {"name": "Mío"}),
            ("DELETE", f"{SOURCES}/{theirs['id']}", None),
            ("POST", f"{SOURCES}/{theirs['id']}/archive", None),
            ("GET", f"{SOURCES}/999999", None),
        ):
            with self.subTest(method=method, path=path):
                self.assertEqual(self.call(method, path, body).status_code, 404)
        self.assertEqual(self.call("GET", f"{SOURCES}/{theirs['id']}", user=2).json()["name"], theirs["name"])
        self.assertIsNone(IncomeSource.objects.get(pk=theirs["id"]).archived_at)


class DeleteAndArchiveTests(IncomeSourceApiTestCase):
    def test_a_source_without_incomes_is_deleted(self):
        unused = self.source()

        self.assertEqual(self.remove_source(unused).status_code, 204)

        self.assertFalse(IncomeSource.objects.filter(pk=unused["id"]).exists())

    def test_a_source_with_incomes_is_archived_instead_and_keeps_its_history(self):
        salary = self.initial("salary")
        income = self.registered(self.account(), income_source_id=salary["id"])

        response = self.remove_source(salary)

        self.assertEqual(response.status_code, 200, response.content)
        self.assertIsNotNone(response.json()["archived_at"])
        self.assertTrue(response.json()["has_records"])
        self.assertEqual(self.call("GET", f"/api/incomes/{income['id']}").json()["income_source_id"], salary["id"])
        listed = {item["id"]: item for item in self.listed()["results"]}
        self.assertIsNotNone(listed[salary["id"]]["archived_at"])

    def test_archiving_twice_keeps_the_first_archive(self):
        source = self.source()
        first = self.archive_source(source).json()["archived_at"]

        second = self.archive_source(source)

        self.assertEqual(second.status_code, 200)
        self.assertEqual(second.json()["archived_at"], first)


class MonthTotalsTests(IncomeSourceApiTestCase):
    def test_contract_example_each_source_the_unassigned_row_and_the_panel_total(self):
        account = self.account()
        salary = self.initial("salary")
        interest = self.initial("interest")
        self.registered(account, amount="1000.00", date="2026-11-05", income_source_id=salary["id"])
        self.registered(account, amount="50.00", date="2026-11-10", income_source_id=interest["id"])
        unassigned = self.registered(account, amount="20.00", date="2026-11-12")
        # Another User and another month do not count.
        other = self.account(user=2)
        self.registered(other, amount="999.00", user=2)
        old = self.account(opening_date="2026-10-01", name="Ahorro", type="savings")
        self.registered(old, amount="77.00", date="2026-10-31", income_source_id=salary["id"])

        page = self.listed(month="2026-11")

        totals = {item["key"]: item["month_total"] for item in page["results"]}
        self.assertEqual(totals, {"salary": "1000.00", "freelance": "0.00", "interest": "50.00", "other": "0.00"})
        self.assertEqual((page["month"], page["unassigned_total"], page["total"]), ("2026-11", "20.00", "1070.00"))
        dashboard = self.call("GET", "/api/dashboard").json()
        self.assertEqual(Decimal(dashboard["income"]), Decimal(page["total"]))
        self.assertEqual(self.listed(month="2026-10")["total"], "77.00")

        available = dashboard["available"]
        balance = self.balance(account)
        response = self.edit_income(unassigned, income_source_id=interest["id"])
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(self.call("GET", "/api/dashboard").json()["available"], available)
        self.assertEqual(self.balance(account), balance)
        page = self.listed(month="2026-11")
        self.assertEqual(page["unassigned_total"], "0.00")
        self.assertEqual(page["total"], "1070.00")

    def test_without_a_month_it_is_the_current_month_and_a_bad_month_is_400(self):
        self.assertEqual(self.listed()["month"], "2026-11")
        for month in ("2026-13", "2026-1", "noviembre", "2026-11-01"):
            with self.subTest(month=month):
                self.assert_rejected(self.call("GET", f"{SOURCES}?month={month}"), "month")

    def test_one_source_reports_its_month_total(self):
        salary = self.initial("salary")
        self.registered(self.account(), amount="40.00", income_source_id=salary["id"])

        shown = self.call("GET", f"{SOURCES}/{salary['id']}?month=2026-11").json()

        self.assertEqual((shown["month_total"], shown["has_records"]), ("40.00", True))


class IncomeSourceOnIncomeTests(IncomeSourceApiTestCase):
    def test_an_income_carries_its_optional_source(self):
        account = self.account()
        salary = self.initial("salary")

        with_source = self.registered(account, income_source_id=salary["id"])
        without = self.registered(account)
        explicit_none = self.registered(account, income_source_id=None)

        self.assertEqual(with_source["income_source_id"], salary["id"])
        self.assertIsNone(without["income_source_id"])
        self.assertIsNone(explicit_none["income_source_id"])
        listed = {item["id"]: item for item in self.call("GET", "/api/incomes").json()["results"]}
        self.assertEqual(listed[with_source["id"]]["income_source_id"], salary["id"])

    def test_a_source_that_is_not_an_integer_is_rejected(self):
        account = self.account()
        for value in ("1", 1.5, True):
            with self.subTest(value=value):
                self.assert_rejected(self.register(account, income_source_id=value), "income_source_id")

    def test_another_users_or_an_unknown_source_is_not_found_and_records_nothing(self):
        account = self.account()
        theirs = self.source(user=2)

        for source_id in (theirs["id"], 999999):
            with self.subTest(source_id=source_id):
                self.assertEqual(self.register(account, income_source_id=source_id).status_code, 404)
        self.assertEqual(self.call("GET", "/api/incomes").json()["results"], [])

    def test_an_archived_source_is_refused_for_new_incomes_and_for_a_change(self):
        account = self.account()
        archived = self.source(name="Beca")
        self.archive_source(archived)
        salary = self.initial("salary")
        income = self.registered(account, income_source_id=salary["id"])

        self.assert_rejected(self.register(account, income_source_id=archived["id"]), "income_source_id")
        self.assert_rejected(self.edit_income(income, income_source_id=archived["id"]), "income_source_id")
        self.assertEqual(self.call("GET", f"/api/incomes/{income['id']}").json()["income_source_id"], salary["id"])

    def test_an_income_whose_source_was_archived_since_can_be_corrected(self):
        account = self.account()
        salary = self.initial("salary")
        income = self.registered(account, income_source_id=salary["id"])
        self.archive_source(salary)

        response = self.edit_income(income, amount="15.00", description="Corregido")

        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual((response.json()["amount"], response.json()["income_source_id"]), ("15.00", salary["id"]))

    def test_an_edit_without_the_source_leaves_the_income_without_one(self):
        account = self.account()
        income = self.registered(account, income_source_id=self.initial("salary")["id"])

        response = self.call(
            "PUT",
            f"/api/incomes/{income['id']}",
            {"amount": income["amount"], "account_id": account["id"], "date": income["date"]},
        )

        self.assertEqual(response.status_code, 200, response.content)
        self.assertIsNone(response.json()["income_source_id"])

    def test_the_source_never_changes_a_balance_or_the_statement(self):
        account = self.account()
        before = self.call("GET", f"/api/accounts/{account['id']}/statement").json()
        income = self.registered(account, amount="100.00", income_source_id=self.initial("salary")["id"])
        with_source = self.call("GET", f"/api/accounts/{account['id']}/statement").json()

        self.edit_income(income, income_source_id=self.initial("freelance")["id"])

        self.assertEqual(self.balance(account), "1100.00")
        self.assertEqual(self.call("GET", f"/api/accounts/{account['id']}/statement").json(), with_source)
        self.assertNotEqual(before, with_source)


class MovementFilterTests(IncomeSourceApiTestCase):
    def movements(self, query, user=1):
        return self.call("GET", f"/api/movements?{query}", user=user)

    def ids(self, query):
        response = self.movements(query)
        self.assertEqual(response.status_code, 200, response.content)
        return [item["id"] for item in response.json()["results"]]

    def test_incomes_filter_by_source_or_by_none(self):
        account = self.account()
        salary = self.initial("salary")
        paid = self.registered(account, income_source_id=salary["id"])
        loose = self.registered(account)

        self.assertEqual(self.ids(f"type=income&income_source_id={salary['id']}"), [paid["id"]])
        self.assertEqual(self.ids("type=income&income_source_id=none"), [loose["id"]])
        listed = self.movements("type=income").json()["results"]
        self.assertEqual({item["id"]: item["income_source_id"] for item in listed}, {paid["id"]: salary["id"], loose["id"]: None})

    def test_an_archived_source_still_filters(self):
        account = self.account()
        salary = self.initial("salary")
        paid = self.registered(account, income_source_id=salary["id"])
        self.archive_source(salary)

        self.assertEqual(self.ids(f"type=income&income_source_id={salary['id']}"), [paid["id"]])

    def test_the_source_filter_needs_incomes_as_the_only_type(self):
        salary = self.initial("salary")
        for query in (
            f"income_source_id={salary['id']}",
            f"type=income&type=expense&income_source_id={salary['id']}",
            "type=expense&income_source_id=none",
        ):
            with self.subTest(query=query):
                self.assert_rejected(self.movements(query), "income_source_id")

    def test_a_malformed_foreign_or_unknown_source_is_refused(self):
        theirs = self.source(user=2)

        self.assert_rejected(self.movements("type=income&income_source_id=abc"), "income_source_id")
        self.assertEqual(self.movements(f"type=income&income_source_id={theirs['id']}").status_code, 404)
        self.assertEqual(self.movements("type=income&income_source_id=999999").status_code, 404)


class PublicApiTests(IncomeSourceApiTestCase):
    def send(self, body, key="key-1", user=1):
        headers = {
            "X-Okane-Service-Key": "expected-key",
            "X-Okane-User-Id": str(user),
            "Idempotency-Key": key,
        }
        return self.client.generic(
            "POST", "/api/v1/movements", data=json.dumps(body), content_type="application/json", headers=headers
        )

    def test_an_income_created_by_api_takes_an_own_source_and_creates_none(self):
        account = self.account()
        salary = self.initial("salary")
        before = IncomeSource.objects.filter(user_id=1).count()

        created = self.send({"type": "income", "account_id": account["id"], "amount": "10.00", "income_source_id": salary["id"]})
        plain = self.send({"type": "income", "account_id": account["id"], "amount": "10.00"}, key="key-2")
        foreign = self.send(
            {"type": "income", "account_id": account["id"], "amount": "10.00", "income_source_id": self.source(user=2)["id"]},
            key="key-3",
        )

        self.assertEqual(created.status_code, 201, created.content)
        self.assertEqual(created.json()["income_source_id"], salary["id"])
        self.assertIsNone(plain.json()["income_source_id"])
        self.assertEqual(foreign.status_code, 404)
        self.assertEqual(IncomeSource.objects.filter(user_id=1).count(), before)
        listed = self.call("GET", "/api/v1/movements?type=income&income_source_id=none").json()["results"]
        self.assertEqual([item["id"] for item in listed], [plain.json()["id"]])


class ErasureTests(IncomeSourceApiTestCase):
    def test_erasing_the_user_erases_their_sources_and_catalog_marker(self):
        account = self.account()
        self.registered(account, income_source_id=self.initial("salary")["id"])
        self.listed(user=2)

        self.assertEqual(self.call("DELETE", "/internal/users/me").status_code, 204)

        self.assertFalse(IncomeSource.objects.filter(user_id=1).exists())
        self.assertFalse(InitialSourceCatalogCopy.objects.filter(pk=1).exists())
        self.assertEqual(IncomeSource.objects.filter(user_id=2).count(), 4)
