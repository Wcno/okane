"""Which Income Sources a User may put on an Income (docs/contratos.md)."""

from django.db.models import Exists, OuterRef
from rest_framework.exceptions import NotFound, ValidationError

from income_sources.models import IncomeSource
from income_sources.provisioning import ensure_initial_catalog
from incomes.models import Income


def owned_by(user_id):
    """The User's Income Sources, archived or not; they start with the initial catalog."""
    ensure_initial_catalog(user_id)
    return IncomeSource.objects.filter(user_id=user_id)


def with_records(sources):
    """Annotate `has_records`: some Income still refers to it."""
    return sources.annotate(has_records=Exists(Income.objects.filter(income_source=OuterRef("pk"))))


def has_records(source):
    return Income.objects.filter(income_source=source).exists()


def assignable(user_id, source_id, *, unchanged_from, archived):
    """Validate `source_id` for an Income and return the Income Source, or None.

    Another User's Income Source is as absent as an unknown one: `404`. An
    archived one is refused, except when an Income already holding it is only
    being corrected (`unchanged_from` is its current id). The row is locked so
    an archive cannot slip between the check and the write.
    """
    if source_id is None:
        return None
    source = owned_by(user_id).select_for_update().filter(pk=source_id).first()
    if source is None:
        raise NotFound
    if source.archived_at is not None and source_id != unchanged_from:
        raise ValidationError({"income_source_id": [archived]})
    return source
