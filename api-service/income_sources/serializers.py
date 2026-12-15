from rest_framework import serializers

from accounts.serializers import messages
from categories.serializers import StrictTextField
from income_sources.models import NAME_MAX_LENGTH, IncomeSource
from income_sources.rules import owned_by

NAME_INVALID = "Escribe el nombre de la Fuente de ingreso."
NAME_TOO_LONG = f"El nombre puede tener hasta {NAME_MAX_LENGTH} caracteres."
NAME_TAKEN = "Ya tienes una Fuente de ingreso con ese nombre. Elige otro."


class IncomeSourceSerializer(serializers.Serializer):
    """Validates an Income Source's name; `context["user_id"]` is the User webapp authenticated."""

    name = StrictTextField(
        max_length=NAME_MAX_LENGTH,
        error_messages={
            **messages(NAME_INVALID, "required", "null", "invalid", "blank"),
            "max_length": NAME_TOO_LONG,
        },
    )

    def validate_name(self, value):
        name = " ".join(value.split())
        if not name:
            raise serializers.ValidationError(NAME_INVALID)
        taken = owned_by(self.context["user_id"]).filter(
            name__iexact=name, archived_at__isnull=True
        )
        if self.instance is not None:
            taken = taken.exclude(pk=self.instance.pk)
        if taken.exists():
            raise serializers.ValidationError(NAME_TAKEN)
        return name

    def create(self, validated_data):
        return IncomeSource.objects.create(user_id=self.context["user_id"], **validated_data)

    def update(self, instance, validated_data):
        instance.name = validated_data["name"]
        instance.save(update_fields=["name"])
        return instance


def represent(source, month_total):
    """`source` comes from `rules.with_records`, so `has_records` is on it."""
    return {
        "id": source.id,
        "name": source.name,
        "key": source.key,
        "has_records": source.has_records,
        "archived_at": source.archived_at.isoformat() if source.archived_at else None,
        "month_total": str(month_total),
    }
