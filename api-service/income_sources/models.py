from django.db import models
from django.db.models import Q
from django.db.models.functions import Lower

NAME_MAX_LENGTH = 40


class InitialSourceCatalogCopy(models.Model):
    """Marks a User who already has their copy of the initial Income Sources.

    Without it, a User who deleted every Income Source would get them back.
    """

    user_id = models.PositiveBigIntegerField(primary_key=True)
    created_at = models.DateTimeField(auto_now_add=True)


class IncomeSource(models.Model):
    """Where an Income came from (GLOSSARY.md, Fuente de ingreso).

    Every User owns their Income Sources, the initial ones included: each User
    gets a copy the first time api-service needs them
    (`income_sources.provisioning`). The copies carry a `key` that fixes their
    icon in the interface; the ones the User creates have none. An Income
    Source only classifies: it never changes a Balance.
    """

    # Users live in webapp-db, so this is the identifier webapp sends, not a foreign key.
    user_id = models.PositiveBigIntegerField(db_index=True)
    name = models.CharField(max_length=NAME_MAX_LENGTH)
    # Which of the initial Income Sources this is a copy of; null for the User's own.
    key = models.CharField(max_length=20, null=True, blank=True)
    # An archived Income Source is never offered for new Incomes; its history stays.
    archived_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["id"]
        constraints = [
            models.UniqueConstraint(
                Lower("name"),
                "user_id",
                condition=Q(archived_at__isnull=True),
                name="income_source_active_name_per_user",
            ),
            models.UniqueConstraint(
                fields=["user_id", "key"], name="income_source_initial_once_per_user"
            ),
        ]
