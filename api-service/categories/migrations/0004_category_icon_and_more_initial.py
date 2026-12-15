from django.db import migrations, models

# Frozen here on purpose: the icons of the first eight initial Categories, by key.
FIRST_ICONS = {
    "housing": "house",
    "food": "utensils",
    "transport": "car",
    "utilities": "zap",
    "health": "heart-pulse",
    "entertainment": "clapperboard",
    "education": "graduation-cap",
    "other": "shapes",
}

# The initial Categories added after the first eight: (key, name, icon).
ADDED = [
    ("shopping", "Compras", "shopping-bag"),
    ("clothing", "Ropa", "shirt"),
    ("pets", "Mascotas", "paw-print"),
    ("travel", "Viajes", "plane"),
    ("beauty", "Belleza", "sparkles"),
    ("subscriptions", "Suscripciones", "tv"),
    ("gifts", "Regalos", "gift"),
    ("insurance", "Seguros", "shield-check"),
]


def give_icons_and_added_categories(apps, schema_editor):
    """Draw each existing initial copy with its icon and give the added Categories to existing Users.

    Only Users who already have their copy need this: the others get the whole
    catalog on first use. A User who already has an active Category of the same
    name, made by themselves, keeps theirs and does not get a twin.
    """
    category = apps.get_model("categories", "Category")
    marker = apps.get_model("categories", "InitialCatalogCopy")

    for key, icon in FIRST_ICONS.items():
        category.objects.filter(key=key).update(icon=icon)

    for user_id in marker.objects.values_list("user_id", flat=True).order_by("user_id"):
        owned = category.objects.filter(user_id=user_id)
        keys = set(owned.exclude(key=None).values_list("key", flat=True))
        names = {name.lower() for name in owned.filter(archived_at=None).values_list("name", flat=True)}
        category.objects.bulk_create(
            [
                category(user_id=user_id, key=key, name=name, icon=icon)
                for key, name, icon in ADDED
                if key not in keys and name.lower() not in names
            ]
        )


class Migration(migrations.Migration):
    dependencies = [("categories", "0003_category_owner_required")]

    operations = [
        migrations.AddField(
            model_name="category",
            name="icon",
            field=models.CharField(default="tag", max_length=30),
        ),
        migrations.RunPython(give_icons_and_added_categories, migrations.RunPython.noop),
    ]
