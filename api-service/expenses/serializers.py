from decimal import Decimal

from rest_framework import serializers
from rest_framework.exceptions import NotFound

from accounts import clock
from accounts.dates import DATE_TOO_OLD, is_too_old, spanish_day
from accounts.models import Account
from accounts.serializers import (
    AMOUNT_LIMIT,
    DecimalStringField,
    StrictIntegerField,
    amount_messages,
    messages,
)
from categories import rules as category_rules
from expenses.models import DESCRIPTION_MAX_LENGTH, Expense

AMOUNT_INVALID = "Escribe un monto mayor que cero, con dos decimales como máximo. Ejemplo: 12.50"
AMOUNT_TOO_LARGE = f"El monto es demasiado grande. El máximo es ${AMOUNT_LIMIT}."
CATEGORY_INVALID = "Elige la Categoría del gasto."
CATEGORY_IS_ARCHIVED = "Esta Categoría está archivada y no admite registros nuevos. Elige otra."
ACCOUNT_REQUIRED = "Elige la Cuenta de la que salió el dinero."
ACCOUNT_IS_INVESTMENT = "Una Cuenta de inversión no admite Gastos. Elige una Cuenta de gastos o de ahorro."
ACCOUNT_IS_ARCHIVED = "Esta Cuenta está archivada y no admite registros nuevos. Elige otra."
DATE_INVALID = "Escribe la fecha del gasto, por ejemplo 2026-11-16."
DATE_IN_FUTURE = "La fecha no puede ser futura. Elige hoy o un día anterior."
DATE_BEFORE_ACCOUNT = "La fecha no puede ser anterior al inicio del registro de la Cuenta ({opening_date})."
DESCRIPTION_NOT_TEXT = "La descripción debe ser texto."
DESCRIPTION_TOO_LONG = f"La descripción admite hasta {DESCRIPTION_MAX_LENGTH} caracteres."


class ExpenseSerializer(serializers.Serializer):
    """Validates an Expense; `context["user_id"]` is the User webapp authenticated.

    The Account is looked up among the User's own and locked, so a concurrent
    archive cannot slip between the check and the write. `validated_data`
    carries the Account object under `account`.
    """

    id = serializers.IntegerField(read_only=True)
    # Read-only: the confirmed occurrence this Expense was born from, if any.
    # `context["occurrence_ids"]` maps Expense ids to it; an absent id is null.
    recurring_payment_occurrence_id = serializers.SerializerMethodField()
    amount = DecimalStringField(
        max_digits=14,
        decimal_places=2,
        min_value=Decimal("0.01"),
        error_messages=amount_messages(AMOUNT_INVALID, AMOUNT_TOO_LARGE),
    )
    category_id = StrictIntegerField(
        error_messages=messages(CATEGORY_INVALID, "required", "null", "invalid"),
    )
    account_id = StrictIntegerField(
        error_messages=messages(ACCOUNT_REQUIRED, "required", "null", "invalid"),
    )
    historical = serializers.BooleanField(read_only=True)
    date = serializers.DateField(
        required=False,
        error_messages=messages(DATE_INVALID, "null", "invalid", "datetime"),
    )
    description = serializers.CharField(
        max_length=DESCRIPTION_MAX_LENGTH,
        required=False,
        allow_blank=True,
        error_messages={
            **messages(DESCRIPTION_NOT_TEXT, "invalid", "null"),
            "max_length": DESCRIPTION_TOO_LONG,
        },
    )

    def get_recurring_payment_occurrence_id(self, expense):
        return self.context.get("occurrence_ids", {}).get(expense.id)

    def validate_category_id(self, value):
        # Correcting an Expense whose Category was archived since keeps it; choosing it is new.
        return category_rules.assignable(
            self.context["user_id"],
            value,
            unchanged_from=self.instance.category_id if self.instance else None,
            invalid=CATEGORY_INVALID,
            archived=CATEGORY_IS_ARCHIVED,
        )

    def validate_account_id(self, value):
        # Another User's Account is as absent as an unknown one.
        account = (
            Account.objects.select_for_update()
            .filter(user_id=self.context["user_id"], pk=value)
            .first()
        )
        if account is None:
            raise NotFound
        return account

    def validate(self, data):
        account = data.pop("account_id")
        # Correcting an Expense on an Account archived since is a correction of
        # history; only moving one into such an Account is a new operation.
        stays = self.instance is not None and self.instance.account_id == account.id
        if not stays:
            if account.type == Account.Type.INVESTMENT:
                raise serializers.ValidationError({"account_id": [ACCOUNT_IS_INVESTMENT]})
            if account.archived_at is not None:
                raise serializers.ValidationError({"account_id": [ACCOUNT_IS_ARCHIVED]})

        if "date" not in data:
            if self.instance is not None:
                raise serializers.ValidationError({"date": [DATE_INVALID]})
            data["date"] = clock.today()
        if data["date"] > clock.today():
            raise serializers.ValidationError({"date": [DATE_IN_FUTURE]})
        data["historical"] = data["date"] < account.opening_date
        if data["historical"] and self.is_reserved_payment():
            raise serializers.ValidationError({"date": [DATE_BEFORE_ACCOUNT.format(opening_date=spanish_day(account.opening_date))]})
        if is_too_old(data, self.instance):
            raise serializers.ValidationError({"date": [DATE_TOO_OLD]})
        data["account"] = account
        return data

    def is_reserved_payment(self):
        if self.instance is None:
            return self.context.get("reservation", False)
        # Edits must use the persisted link, independent of the submitted account.
        from recurring_payments.models import RecurringPaymentOccurrence

        return RecurringPaymentOccurrence.objects.filter(
            user_id=self.context["user_id"], expense_id=self.instance.pk
        ).exists()

    def create(self, validated_data):
        return Expense.objects.create(user_id=self.context["user_id"], **validated_data)

    def update(self, instance, validated_data):
        validated_data.setdefault("description", "")
        for field, value in validated_data.items():
            setattr(instance, field, value)
        instance.save()
        return instance
