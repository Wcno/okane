"""The initial Income Sources every User starts from (docs/contratos.md).

api-service has no sign-up hook, so a User's copy is made the first time their
Income Sources are needed, as with Categories. The marker's primary key makes
two simultaneous first requests harmless: one waits for the other's commit.
"""

from django.db import transaction

from income_sources.models import IncomeSource, InitialSourceCatalogCopy

# (key, name). A new entry needs a migration for the Users who already have
# their copy, or only new Users would get it.
INITIAL_CATALOG = [
    ("salary", "Salario"),
    ("freelance", "Trabajo independiente"),
    ("interest", "Intereses"),
    ("other", "Otros ingresos"),
]


def ensure_initial_catalog(user_id):
    if InitialSourceCatalogCopy.objects.filter(pk=user_id).exists():
        return
    with transaction.atomic():
        _, created = InitialSourceCatalogCopy.objects.get_or_create(pk=user_id)
        if created:
            IncomeSource.objects.bulk_create(
                [IncomeSource(user_id=user_id, key=key, name=name) for key, name in INITIAL_CATALOG]
            )
