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
from income_sources import rules as source_rules
from incomes.models import DESCRIPTION_MAX_LENGTH, Income

AMOUNT_INVALID = "Escribe un monto mayor que cero, con dos decimales como máximo. Ejemplo: 12.50"
AMOUNT_TOO_LARGE = f"El monto es demasiado grande. El máximo es ${AMOUNT_LIMIT}."
ACCOUNT_REQUIRED = "Elige la Cuenta a la que entró el dinero."
ACCOUNT_IS_INVESTMENT = "Una Cuenta de inversión no admite Ingresos. Elige una Cuenta de gastos o de ahorro."
ACCOUNT_IS_ARCHIVED = "Esta Cuenta está archivada y no admite registros nuevos. Elige otra."
DATE_INVALID = "Escribe la fecha del ingreso, por ejemplo 2026-11-16."
DATE_IN_FUTURE = "La fecha no puede ser futura. Elige hoy o un día anterior."
DATE_BEFORE_ACCOUNT = "La fecha no puede ser anterior al inicio del registro de la Cuenta ({opening_date})."
SOURCE_INVALID = "Elige una Fuente de ingreso de la lista, o ninguna."
SOURCE_IS_ARCHIVED = "Esta Fuente de ingreso está archivada y no admite Ingresos nuevos. Elige otra."
DESCRIPTION_NOT_TEXT = "La descripción debe ser texto."
DESCRIPTION_TOO_LONG = f"La descripción admite hasta {DESCRIPTION_MAX_LENGTH} caracteres."


class IncomeSerializer(serializers.Serializer):
    """Validates an Income; `context["user_id"]` is the User webapp authenticated.

    The Account is looked up among the User's own and locked, so a concurrent
    archive cannot slip between the check and the write. `validated_data`
    carries the Account object under `account` and the Income Source, or
    None, under `income_source`. Leaving `income_source_id` out means none,
    like an absent description.
    """

    id = serializers.IntegerField(read_only=True)
    amount = DecimalStringField(
        max_digits=14,
        decimal_places=2,
        min_value=Decimal("0.01"),
        error_messages=amount_messages(AMOUNT_INVALID, AMOUNT_TOO_LARGE),
    )
    account_id = StrictIntegerField(
        error_messages=messages(ACCOUNT_REQUIRED, "required", "null", "invalid"),
    )
    income_source_id = StrictIntegerField(
        required=False,
        allow_null=True,
        error_messages=messages(SOURCE_INVALID, "invalid"),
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
        # Correcting an Income on an Account archived since is a correction of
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
        if is_too_old(data, self.instance):
            raise serializers.ValidationError({"date": [DATE_TOO_OLD]})
        data["account"] = account
        data["income_source"] = source_rules.assignable(
            self.context["user_id"],
            data.pop("income_source_id", None),
            # Correcting an Income whose Income Source was archived since keeps it.
            unchanged_from=self.instance.income_source_id if self.instance else None,
            archived=SOURCE_IS_ARCHIVED,
        )
        return data

    def create(self, validated_data):
        return Income.objects.create(user_id=self.context["user_id"], **validated_data)

    def update(self, instance, validated_data):
        validated_data.setdefault("description", "")
        for field, value in validated_data.items():
            setattr(instance, field, value)
        instance.save()
        return instance
