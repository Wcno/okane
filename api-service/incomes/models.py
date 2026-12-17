from django.db import models
from django.db.models import Q

from accounts.models import Account

DESCRIPTION_MAX_LENGTH = 140


class Income(models.Model):
    """Money that entered an Account (GLOSSARY.md, Ingreso); it has no Category.

    Its Income Source is optional and only classifies it: Incomes recorded
    before Income Sources existed have none.
    """

    # Users live in webapp-db, so this is the identifier webapp sends, not a foreign key.
    user_id = models.PositiveBigIntegerField()
    # An Account with Incomes is archived, never deleted (ADR 0002).
    account = models.ForeignKey(Account, on_delete=models.PROTECT, related_name="incomes")
    # An Income Source with Incomes is archived, never deleted.
    income_source = models.ForeignKey(
        "income_sources.IncomeSource",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="incomes",
    )
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    historical = models.BooleanField(default=False)
    date = models.DateField()
    description = models.CharField(max_length=DESCRIPTION_MAX_LENGTH, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-date", "-id"]
        indexes = [models.Index(fields=["user_id", "-date", "-id"], name="income_user_feed")]
        constraints = [
            models.CheckConstraint(condition=Q(amount__gt=0), name="income_amount_positive"),
        ]
