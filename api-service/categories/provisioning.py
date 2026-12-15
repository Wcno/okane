"""The initial Categories every User starts from (docs/contratos.md).

api-service has no sign-up hook, so a User's copy is made the first time their
Categories are needed. The check is one query; the marker's primary key makes
two simultaneous first requests harmless: one waits for the other's commit.
"""

from django.db import transaction

from categories.models import Category, InitialCatalogCopy

# (key, name, icon). The first eight came first; the rest were added later and
# migration 0004 gave them to the Users who already had their copy. A new entry
# needs the same kind of migration, or only new Users would get it.
INITIAL_CATALOG = [
    ("housing", "Vivienda", "house"),
    ("food", "Alimentación", "utensils"),
    ("transport", "Transporte", "car"),
    ("utilities", "Servicios", "zap"),
    ("health", "Salud", "heart-pulse"),
    ("entertainment", "Entretenimiento", "clapperboard"),
    ("education", "Educación", "graduation-cap"),
    ("other", "Otros", "shapes"),
    ("shopping", "Compras", "shopping-bag"),
    ("clothing", "Ropa", "shirt"),
    ("pets", "Mascotas", "paw-print"),
    ("travel", "Viajes", "plane"),
    ("beauty", "Belleza", "sparkles"),
    ("subscriptions", "Suscripciones", "tv"),
    ("gifts", "Regalos", "gift"),
    ("insurance", "Seguros", "shield-check"),
]


def ensure_initial_catalog(user_id):
    if InitialCatalogCopy.objects.filter(pk=user_id).exists():
        return
    with transaction.atomic():
        _, created = InitialCatalogCopy.objects.get_or_create(pk=user_id)
        if created:
            Category.objects.bulk_create(
                [
                    Category(user_id=user_id, key=key, name=name, icon=icon)
                    for key, name, icon in INITIAL_CATALOG
                ]
            )
