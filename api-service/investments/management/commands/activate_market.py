"""One-time opt-in for held example listings, never private assets."""
import time

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from accounts import clock
from investments import prices, quotes
from investments.models import Asset, InvestmentTransaction, ReferencePrice
from investments.views import lock_investment_accounts, remember

from .remap_sample_assets import compatible


@transaction.atomic
def activate(source, candidate, bars):
    remember([candidate])
    target = Asset.objects.get(provider=candidate.provider, symbol=candidate.symbol, market=candidate.market)
    if not compatible(source, target) or target.market != source.market:
        return False
    if len(prices.store_series(target, bars, clock.today())) < 2:
        return False
    owners = InvestmentTransaction.objects.filter(asset=source).values_list("user_id", flat=True)
    for owner in sorted(set(owners)):
        lock_investment_accounts(owner)
        # Avoid merging two cost bases or overriding a manual price.
        if InvestmentTransaction.objects.filter(user_id=owner, asset=target).exists():
            continue
        if ReferencePrice.objects.filter(user_id=owner, asset=target).exists():
            continue
        ReferencePrice.objects.filter(user_id=owner, asset=source).update(asset=target)
        InvestmentTransaction.objects.filter(user_id=owner, asset=source).update(asset=target)
    return True


class Command(BaseCommand):
    help = "Link exact USD sample matches after verifying at least two market closes."

    def add_arguments(self, parser):
        parser.add_argument("--verify-provider", action="store_true")

    def handle(self, **options):
        service = quotes.provider()
        if not isinstance(service, quotes.TwelveDataQuotes):
            raise CommandError("Twelve Data is not configured.")
        sources = list(prices.held_assets().filter(provider="sample", currency="USD"))
        verified = 0
        for index, source in enumerate(sources):
            if index:
                time.sleep(prices.SECONDS_BETWEEN_REQUESTS)
            try:
                matches = [item for item in service.search(source.symbol)
                           if item.market == source.market and compatible(source, item)]
                if len(matches) != 1:
                    continue
                time.sleep(prices.SECONDS_BETWEEN_REQUESTS)
                bars = service.closes(matches[0], 260)
                verified += int(activate(source, matches[0], bars))
            except (quotes.QuotesRateLimited, quotes.AccessDenied):
                self.stderr.write("Quota or access denied. Retry activation later.")
                break
            except quotes.QuotesUnavailable:
                continue
        if options["verify_provider"] and not verified:
            probe = quotes.AssetCandidate(quotes.TWELVE_DATA, "XNGS", "NVDA", "NVIDIA", "Common Stock", "USD")
            try:
                bars = service.closes(probe, 5)
            except quotes.QuotesUnavailable:
                raise CommandError("Market verification failed. Check access and quota.") from None
            if len({bar.date for bar in bars if bar.value > 0}) < 2:
                raise CommandError("Market verification requires two distinct closes.")
            self.stdout.write("Provider verified using two or more USD closes.")
        remaining = prices.held_assets().filter(provider="sample").count()
        self.stdout.write(f"Market enabled. Verified listings={verified}, remaining sample listings={remaining}.")
