"""Daily portfolio history. Account cash is shared, never added to a class subtotal."""
from calendar import monthrange
from datetime import date, timedelta
from decimal import Decimal
from hashlib import sha256

from django.core.cache import cache
from rest_framework.decorators import api_view
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.response import Response

from accounts import clock, ledger
from accounts.models import Account
from investments.holdings import Holding, exact
from investments.models import InvestmentTransaction, ReferencePrice
from investments.positions import CENT, fixed, reference_price, value_of
from investments.prices import market_prices
from investments.quotes import DIGITAL_CURRENCY

DAY = timedelta(days=1)


def filters(request, required=False):
    kind = request.query_params.get("kind")
    allowed = ("crypto", "securities", "all") if required else ("crypto", "securities", None)
    if kind not in allowed:
        raise ValidationError({"kind": ["Selecciona Inversiones, Bolsa de valores o Criptomonedas."]})
    raw = request.query_params.get("account")
    account = None
    if raw is not None:
        if not raw.isdecimal() or len(raw) > 18:
            raise NotFound
        account = int(raw)
        if not Account.objects.filter(pk=account, user_id=request.okane_user_id, type="investment").exists():
            raise NotFound
    return kind, account


def start_day(today, span, first):
    months = {"1M": 1, "6M": 6, "1Y": 12, "5Y": 60}
    if span in ("1D", "1W"):
        return today - DAY * (1 if span == "1D" else 6)
    if span == "MAX":
        return first
    if span == "YTD":
        return today.replace(month=1, day=1)
    if span not in months:
        raise ValidationError({"range": ["Elige un intervalo válido."]})
    year, month = divmod(today.year * 12 + today.month - 1 - months[span], 12)
    return date(year, month + 1, min(today.day, monthrange(year, month + 1)[1]))


def money(value):
    return fixed(value, CENT)


@api_view(["GET"])
@exact
def performance_series(request):
    kind, account = filters(request, required=True)
    user, today = request.okane_user_id, clock.today()
    accounts = Account.objects.filter(user_id=user, type="investment", opening_date__lte=today)
    if account is not None:
        accounts = accounts.filter(pk=account)
    lines = [line for broker in accounts for line in ledger.statement(broker) if line["date"] <= today]
    trades = InvestmentTransaction.objects.filter(account__in=accounts, user_id=user, date__lte=today)
    if kind == "crypto":
        trades = trades.filter(asset__asset_type=DIGITAL_CURRENCY)
    elif kind == "securities":
        trades = trades.exclude(asset__asset_type=DIGITAL_CURRENCY)
    trades = list(trades.select_related("asset").order_by("date", "id"))
    ids = {trade.asset_id for trade in trades}
    quotes = list(market_prices().filter(asset_id__in=ids, date__lte=today))
    manual = list(ReferencePrice.objects.filter(user_id=user, asset_id__in=ids, date__lte=today))
    first = trades[0].date if trades else today
    if kind == "all":
        first = min((broker.opening_date for broker in accounts), default=today)
    start = start_day(today, request.query_params.get("range", "1M"), first)
    # Include edits, erasures and prices in the cache revision, even across workers.
    revision = sha256(repr((lines, [vars(t) | {"_state": None, "symbol": t.asset.symbol} for t in trades],
                            [(q.asset_id, q.date, q.value) for q in quotes + manual], len(quotes))).encode()).hexdigest()
    key = f"series:{user}:{account}:{kind}:{start}:{today}:{revision}"
    result = cache.get(key)
    if result is not None:
        return Response(result)
    events = {}
    for group, records in enumerate((lines, trades, quotes, manual)):
        for item in records:
            day = item["date"] if group == 0 else item.date
            events.setdefault(day, []).append((group, item))
    cash = contribution = Decimal(0)
    holdings, last, closes, own = {}, {}, {}, {}
    points, history, purchases = [], [], []
    estimated = False
    # Visit events before the range once. Only emit days inside the requested range.
    days = sorted(d for d in events if d < start)
    days.extend(start + DAY * i for i in range((today - start).days + 1))
    for day in days:
        for group, item in events.get(day, ()):
            if group == 0:
                cash += Decimal(item["amount"])
                if item["kind"] in ("opening", "transfer_in", "transfer_out"):
                    contribution += Decimal(item["amount"])
            elif group == 1:
                mark = dict(
                    id=item.id, date=day.isoformat(), type=item.type, symbol=item.asset.symbol,
                    asset_id=item.asset_id, account_id=item.account_id,
                    units=str(item.units) if item.units else None,
                    unit_price=str(item.unit_price) if item.unit_price else None,
                    commission=money(item.commission), cash_amount=money(item.cash_amount),
                )
                history.append(mark)
                if item.type == "buy":
                    purchases.append((mark, item))
                if item.type != "dividend":
                    pair = (item.account_id, item.asset_id)
                    holdings[pair] = holdings.get(pair, Holding()).apply(
                        item.type, item.units, item.unit_price, item.commission)
                    last[item.asset_id] = item
            else:
                (closes if group == 2 else own)[item.asset_id] = item
        if day < start:
            continue
        value = Decimal(0)
        for (_, asset), holding in holdings.items():
            if holding.units:
                price = reference_price(last[asset], own.get(asset), closes.get(asset))
                estimated |= price["source"] == "last_transaction"
                value += value_of(holding.units, price)
        total = value + cash if kind == "all" else value
        points.append(dict(date=day.isoformat(), value=money(total), positions_value=money(value),
                           cash=money(cash), net_contribution=money(contribution)))
    lots = []
    for mark, trade in purchases:
        asset = trade.asset_id
        price = reference_price(last[asset], own.get(asset), closes.get(asset))
        gain = value_of(trade.units, price) - trade.cash_amount - trade.commission
        lots.append(dict(mark, gain=money(gain)))
    marks = [mark for mark in history if mark["date"] >= start.isoformat()]
    result = dict(points=points, marks=marks, history=history, purchases=lots, estimated=estimated)
    if len(points) <= 4000:
        cache.set(key, result, timeout=600)
    return Response(result)


def changes(rows, as_of):
    history = {}
    for quote in market_prices().filter(asset_id__in=[row["asset"]["id"] for row in rows],
                                        date__lte=as_of).order_by("-date"):
        pair = history.setdefault(quote.asset_id, [])
        if len(pair) < 2:
            pair.append(quote.value)
    total = previous = Decimal(0)
    complete = bool(rows)
    for row in rows:
        pair = history.get(row["asset"]["id"], [])
        row.update(day_change=None, day_change_percent=None)
        if len(pair) != 2:
            complete = False
            continue
        now, before = [sum(value_of(Decimal(a["units"]), {"value": price})
                           for a in row["accounts"]) for price in pair]
        delta = now - before
        row.update(day_change=money(delta), day_change_percent=money(delta * 100 / before) if before else None)
        total += delta
        previous += before
    return dict(day_change=money(total) if complete else None,
                day_change_percent=money(total * 100 / previous) if complete and previous else None)
