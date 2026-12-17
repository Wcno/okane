"""The monthly series of the User's Patrimonio and what moved it (docs/contratos.md, ADR 0004).

Patrimonio at a closing = the Balances of the non-investment Accounts + the value of the
investment Accounts (cash and Positions). Each month's change splits into the opening
balances of the Accounts that start in it, its Ahorro neto and its Rendimiento del período,
so that final - initial = incorporations + net savings + return. Nothing is stored.

`net_worth_at` asks the ledger and the portfolio for one closing, the figure the Panel
shows. The series reads the User's records once and replays them in memory, closing
after closing, with the same rules: the ledger's Statements for signed amounts, the
average-cost Holding for Positions and `reference_price` / `value_of` for prices. Its
last closing is checked against `net_worth_at`'s own; if they ever disagree, the series
is computed again one closing at a time, the way `net_worth_at` does it.
"""

import datetime
import logging
from decimal import Decimal

from accounts import clock, ledger
from accounts.models import Account
from expenses.models import Expense
from incomes.models import Income
from investments.holdings import Holding, exact
from investments.models import InvestmentTransaction, ReferencePrice
from investments.performance import money, portfolio_of
from investments.positions import LAST_TRANSACTION, reference_price, value_of
from investments.prices import market_prices
from recurring_payments import schedule

logger = logging.getLogger(__name__)

ZERO = Decimal("0.00")
# The Net Contribution of an investment Account is its opening balance, the first
# Contribution, plus Transfers in minus Transfers out (ledger.net_contributions): these
# are the Statement lines that carry them.
CONTRIBUTION_KINDS = frozenset({"opening", "transfer_in", "transfer_out"})
# Before the first day there is ever nothing: the opening of a series starting on
# date.min has no day before it to close.
NOTHING = {"net_worth": ZERO, "cumulative_return": ZERO, "estimated": False}


def _total(amounts):
    return sum(amounts, ZERO)


def _closing(user_id, accounts, as_of):
    """Patrimonio, cumulative Rendimiento and whether any price is an estimate at the end of `as_of`."""
    cash_accounts = [
        account
        for account in accounts
        if account.type != Account.Type.INVESTMENT and account.opening_date <= as_of
    ]
    balances = ledger.balances(cash_accounts, as_of)
    portfolio = portfolio_of(user_id, as_of)
    return {
        "net_worth": _total(balances.values()) + Decimal(portfolio["value"]),
        "cumulative_return": Decimal(portfolio["return"]["amount"]),
        "estimated": portfolio["estimated"],
    }


def net_worth_at(user_id, as_of):
    """The User's Patrimonio at the end of `as_of`, the figure the Panel shows."""
    accounts = list(Account.objects.filter(user_id=user_id, opening_date__lte=as_of))
    return _closing(user_id, accounts, as_of)["net_worth"]


class _Running:
    """The sum of dated amounts up to a day, for days that never go back."""

    def __init__(self, dated):
        self._dated = sorted(dated, key=lambda item: item[0])
        self._next = 0
        self._total = ZERO

    def at(self, day):
        while self._next < len(self._dated) and self._dated[self._next][0] <= day:
            self._total += Decimal(self._dated[self._next][1])
            self._next += 1
        return self._total


class _Latest:
    """The latest record per Asset up to a day, for days that never go back.

    Records come ordered by date then id, so on one day the last registered wins.
    """

    def __init__(self, records):
        self._records = records
        self._next = 0
        self.current = {}

    def at(self, day):
        while self._next < len(self._records) and self._records[self._next].date <= day:
            record = self._records[self._next]
            self.current[record.asset_id] = record
            self._next += 1
        return self.current


class _Replay:
    """The User's closings rebuilt from one read of their records, in increasing days."""

    def __init__(self, user_id, accounts, today):
        self._accounts = accounts
        self._balances = {}
        self._contributions = {}
        for account in accounts:
            lines = [line for line in ledger.statement(account) if line["balance"] is not None]
            self._balances[account.id] = _Running((line["date"], line["amount"]) for line in lines)
            if account.type == Account.Type.INVESTMENT:
                self._contributions[account.id] = _Running(
                    (line["date"], line["amount"]) for line in lines if line["kind"] in CONTRIBUTION_KINDS
                )

        # The same purchases and sales, in the same order, that investments.positions.held replays.
        self._trades = list(
            InvestmentTransaction.objects.filter(
                user_id=user_id,
                date__lte=today,
                type__in=[InvestmentTransaction.Type.BUY, InvestmentTransaction.Type.SELL],
            ).order_by("date", "id")
        )
        self._next_trade = 0
        self._holdings = {}
        self._last_trade = {}
        asset_ids = {trade.asset_id for trade in self._trades}
        self._manual = _Latest(
            list(
                ReferencePrice.objects.filter(
                    user_id=user_id, date__lte=today, asset_id__in=asset_ids
                ).order_by("date", "id")
            )
        )
        self._quoted = _Latest(
            list(
                market_prices()
                .filter(date__lte=today, asset_id__in=asset_ids)
                .order_by("date", "id")
            )
        )

    def _apply_trades(self, day):
        while self._next_trade < len(self._trades) and self._trades[self._next_trade].date <= day:
            trade = self._trades[self._next_trade]
            key = (trade.asset_id, trade.account_id)
            self._holdings[key] = self._holdings.get(key, Holding()).apply(
                trade.type, trade.units, trade.unit_price, trade.commission
            )
            self._last_trade[trade.asset_id] = trade
            self._next_trade += 1

    @exact
    def closing(self, day):
        """What `_closing` gives for `day`; each call must be for a day not before the last one."""
        open_accounts = [account for account in self._accounts if account.opening_date <= day]
        investment = [account for account in open_accounts if account.type == Account.Type.INVESTMENT]
        balances = [
            self._balances[account.id].at(day)
            for account in open_accounts
            if account.type != Account.Type.INVESTMENT
        ]
        cash = _total(self._balances[account.id].at(day) for account in investment)
        net_contribution = _total(self._contributions[account.id].at(day) for account in investment)

        self._apply_trades(day)
        manual, quoted = self._manual.at(day), self._quoted.at(day)
        valued = {account.id for account in investment}
        prices = {}
        positions_value = ZERO
        estimated = False
        for (asset_id, account_id), holding in self._holdings.items():
            # The Account is the unit of valuation: each one rounds its own value to cents.
            if holding.units <= 0 or account_id not in valued:
                continue
            if asset_id not in prices:
                prices[asset_id] = reference_price(
                    self._last_trade[asset_id], manual.get(asset_id), quoted.get(asset_id)
                )
            price = prices[asset_id]
            positions_value += value_of(holding.units, price)
            estimated = estimated or price["source"] == LAST_TRANSACTION

        value = cash + positions_value
        return {
            "net_worth": _total(balances) + Decimal(money(value)),
            "cumulative_return": Decimal(money(value - net_contribution)),
            "estimated": estimated,
        }


def _month_totals(model, user_id, today):
    totals = {}
    for day, amount in model.objects.filter(user_id=user_id, date__lte=today, historical=False).values_list("date", "amount"):
        month = schedule.month_start(day)
        totals[month] = totals.get(month, ZERO) + amount
    return totals


def _periods(accounts, closing, incomes, expenses, today):
    closings = {}

    def closed(day):
        if day not in closings:
            closings[day] = closing(day)
        return closings[day]

    periods = []
    month = schedule.month_start(min(account.opening_date for account in accounts))
    while month <= today:
        end = min(schedule.month_end(month), today)
        if month == datetime.date.min:
            start, opening = month, NOTHING
        else:
            start = month - datetime.timedelta(days=1)
            opening = closed(start)
        final = closed(end)
        incorporations = _total(
            account.opening_balance for account in accounts if month <= account.opening_date <= end
        )
        net_savings = incomes.get(month, ZERO) - expenses.get(month, ZERO)
        periods.append(
            {
                # strftime does not pad years before 1000 on every platform.
                "month": f"{month.year:04d}-{month.month:02d}",
                "opening_cut": start.isoformat(),
                "closing_cut": end.isoformat(),
                "opening_net_worth": str(opening["net_worth"]),
                "net_worth": str(final["net_worth"]),
                "opening_balances_added": str(incorporations),
                "net_savings": str(net_savings),
                "return": str(final["cumulative_return"] - opening["cumulative_return"]),
                "estimated": final["estimated"],
            }
        )
        month = schedule.month_end(month) + datetime.timedelta(days=1)
    return periods, closings


def history_of(user_id):
    """One entry per month from the first Account's start to the current month, which ends today."""
    today = clock.today()
    accounts = list(Account.objects.filter(user_id=user_id, opening_date__lte=today))
    if not accounts:
        return {"as_of": today.isoformat(), "periods": []}

    incomes = _month_totals(Income, user_id, today)
    expenses = _month_totals(Expense, user_id, today)
    replay = _Replay(user_id, accounts, today)
    periods, closings = _periods(accounts, replay.closing, incomes, expenses, today)

    reference = _closing(user_id, accounts, today)
    if closings[today] != reference:
        logger.error(
            "The net worth series of user %s disagrees with its reference closing of %s; "
            "computing it one closing at a time.",
            user_id,
            today,
        )
        periods, _ = _periods(
            accounts, lambda day: _closing(user_id, accounts, day), incomes, expenses, today
        )
    return {"as_of": today.isoformat(), "periods": periods}
