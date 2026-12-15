from decimal import Decimal

from django.db import IntegrityError, transaction
from django.db.models import Sum
from django.utils import timezone
from rest_framework.decorators import api_view
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.response import Response

from accounts import clock
from budgets.serializers import parse_month
from income_sources.rules import has_records, owned_by, with_records
from income_sources.serializers import NAME_TAKEN, IncomeSourceSerializer, represent
from incomes.models import Income
from recurring_payments import schedule

MONTH_INVALID = "Elige un mes, por ejemplo 2026-11."
ZERO = Decimal("0.00")


def requested_month(request):
    """The `month` asked for, or the current month in Panama."""
    text = request.query_params.get("month")
    if text is None:
        return schedule.month_start(clock.today())
    month = parse_month(text)
    if month is None:
        raise ValidationError({"month": [MONTH_INVALID]})
    return month


def month_totals(user_id, month):
    """What entered in the month per Income Source id; the key `None` is the Incomes without one."""
    rows = (
        Income.objects.filter(user_id=user_id, date__gte=month, date__lte=schedule.month_end(month))
        .values("income_source_id")
        .annotate(total=Sum("amount"))
    )
    return {row["income_source_id"]: row["total"] for row in rows}


def owned_source(request, source_id, lock=False):
    """The User's Income Source; another User's id is as absent as an unknown one."""
    sources = owned_by(request.okane_user_id).filter(pk=source_id)
    source = (sources.select_for_update() if lock else sources).first()
    if source is None:
        raise NotFound
    return source


def shown(source, month):
    """The Income Source as the API represents it, with its records flag and month total."""
    totals = month_totals(source.user_id, month)
    annotated = with_records(type(source).objects.filter(pk=source.pk)).get()
    return represent(annotated, totals.get(source.pk, ZERO))


def save_unique(serializer):
    """Save; a concurrent twin of the same name comes back as a conflict response."""
    try:
        with transaction.atomic():
            return serializer.save(), None
    except IntegrityError:
        return None, Response({"errors": {"form": [NAME_TAKEN]}}, status=409)


def archive(source, month):
    if source.archived_at is None:
        source.archived_at = timezone.now()
        source.save(update_fields=["archived_at"])
    return Response(shown(source, month))


@api_view(["GET", "POST"])
@transaction.atomic
def income_source_collection(request):
    user_id = request.okane_user_id
    month = requested_month(request)
    if request.method == "POST":
        serializer = IncomeSourceSerializer(data=request.data, context={"user_id": user_id})
        serializer.is_valid(raise_exception=True)
        source, conflict = save_unique(serializer)
        return conflict or Response(shown(source, month), status=201)
    totals = month_totals(user_id, month)
    results = [
        represent(source, totals.get(source.pk, ZERO))
        for source in with_records(owned_by(user_id))
    ]
    return Response(
        {
            "month": month.strftime("%Y-%m"),
            "results": results,
            "unassigned_total": str(totals.get(None, ZERO)),
            "total": str(sum(totals.values(), ZERO)),
        }
    )


@api_view(["GET", "PUT", "DELETE"])
@transaction.atomic
def income_source_detail(request, source_id):
    month = requested_month(request)
    source = owned_source(request, source_id, lock=request.method != "GET")
    if request.method == "DELETE":
        # Deleting an Income Source with Incomes would rewrite history, so it is archived.
        if not has_records(source):
            source.delete()
            return Response(status=204)
        return archive(source, month)
    if request.method == "PUT":
        serializer = IncomeSourceSerializer(
            source, data=request.data, context={"user_id": request.okane_user_id}
        )
        serializer.is_valid(raise_exception=True)
        source, conflict = save_unique(serializer)
        if conflict:
            return conflict
    return Response(shown(source, month))


@api_view(["POST"])
@transaction.atomic
def income_source_archive(request, source_id):
    return archive(owned_source(request, source_id, lock=True), requested_month(request))
