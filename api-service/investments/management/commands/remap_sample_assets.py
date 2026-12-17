from django.core.management.base import BaseCommand
from django.db import transaction
from django.db.models import Q

from investments import quotes
from investments.models import Asset, InvestmentTransaction, ReferencePrice
from investments.views import lock_investment_accounts, remember


def compatible(source, target):
    if target.symbol != source.symbol or target.currency != "USD" or source.currency != "USD":
        return False
    if target.asset_type != source.asset_type or not quotes.TwelveDataQuotes.supports(target):
        return False
    if source.provider == "manual":
        return target.market in quotes.US_MARKETS or source.asset_type == quotes.DIGITAL_CURRENCY
    return source.market == target.market or (
        source.market == "XNAS" and target.market in {"XNGS", "XNMS", "XNCM"}
    )


def resolve(source, service):
    stored = Asset.objects.filter(provider=quotes.TWELVE_DATA, symbol=source.symbol)
    matches = {a.market: a for a in stored if compatible(source, a)}
    if source.market in matches:
        return matches[source.market]
    if service and isinstance(service, quotes.TwelveDataQuotes):
        for candidate in service.search(source.symbol):
            if compatible(source, candidate):
                matches.setdefault(candidate.market, candidate)
    if len(matches) == 1:
        return next(iter(matches.values()))


@transaction.atomic
def move(source, target, apply):
    trades = InvestmentTransaction.objects.filter(asset=source)
    prices = ReferencePrice.objects.filter(asset=source)
    if apply:
        users = set(trades.values_list("user_id", flat=True)) | set(prices.values_list("user_id", flat=True))
        for owner in sorted(users):
            lock_investment_accounts(owner)
        trades = trades.filter(user_id__in=users)
        prices = prices.filter(user_id__in=users).select_for_update()
        if not isinstance(target, Asset):
            remember([target])
            target = Asset.objects.get(provider=target.provider, market=target.market, symbol=target.symbol)
            if not compatible(source, target):
                raise ValueError("Incompatible stored destination")
    count = trades.update(asset=target) if apply else trades.count()
    conflicts = moved = 0
    for price in prices:
        collision = isinstance(target, Asset) and ReferencePrice.objects.filter(
            user_id=price.user_id, asset=target, date=price.date
        ).exists()
        if collision:
            conflicts += 1
            if apply:
                price.delete()
        else:
            moved += 1
            if apply:
                price.asset = target
                price.save(update_fields=["asset"])
    return count, moved, conflicts


class Command(BaseCommand):
    help = "Map offline holdings to verified provider listings. Preview unless --apply is given."

    def add_arguments(self, parser):
        mode = parser.add_mutually_exclusive_group()
        mode.add_argument("--apply", action="store_true")
        mode.add_argument("--dry-run", action="store_true")
        parser.add_argument("--symbol")

    def handle(self, **options):
        assets = Asset.objects.filter(provider__in=["sample", "manual"]).filter(
            Q(pk__in=InvestmentTransaction.objects.values("asset_id"))
            | Q(pk__in=ReferencePrice.objects.values("asset_id"))
        )
        if options["symbol"]:
            assets = assets.filter(symbol__iexact=options["symbol"])
        self.stdout.write("APPLY" if options["apply"] else "DRY RUN")
        changed = 0
        service = quotes.provider()
        for source in assets:
            try:
                target = resolve(source, service)
            except (quotes.QuotesRateLimited, quotes.AccessDenied):
                self.stderr.write("Provider limit or access denied. Resume later.")
                break
            except quotes.QuotesUnavailable:
                self.stderr.write(f"{source.symbol}: unavailable")
                continue
            if target is None:
                self.stdout.write(f"{source.symbol} #{source.pk}: no unique compatible destination")
                continue
            trades, prices, conflicts = move(source, target, options["apply"])
            changed += trades + prices + conflicts
            self.stdout.write(f"{source.symbol} #{source.pk} -> {target.market} trades={trades} prices={prices} conflicts={conflicts}")
        self.stdout.write(f"changes={changed}")
