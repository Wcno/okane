import time

from django.core.management.base import BaseCommand, CommandError

from accounts import clock
from investments import prices, quotes


class Command(BaseCommand):
    help = "Fetch verified daily bars for held USD assets. Repeat with --symbol to resume."

    def add_arguments(self, parser):
        parser.add_argument("--symbol")
        parser.add_argument("--outputsize", type=int, default=260)

    def handle(self, **options):
        size = options["outputsize"]
        if not 2 <= size <= 5000:
            raise CommandError("Use an output size between 2 and 5000.")
        service = quotes.provider()
        if not isinstance(service, quotes.TwelveDataQuotes):
            raise CommandError("Configure Twelve Data first.")
        assets = prices.held_assets()
        if options["symbol"]:
            assets = assets.filter(symbol__iexact=options["symbol"])
        requested = False
        for asset in assets:
            if not service.supports(asset):
                continue
            if requested:
                time.sleep(prices.SECONDS_BETWEEN_REQUESTS)
            requested = True
            try:
                bars = service.closes(asset, size)
            except (quotes.QuotesRateLimited, quotes.AccessDenied):
                self.stderr.write("Quota or credentials unavailable. Resume later.")
                break
            except quotes.QuotesUnavailable:
                self.stderr.write(f"{asset.symbol}: unavailable")
                continue
            saved = len(prices.store_series(asset, bars, clock.today()))
            self.stdout.write(f"{asset.symbol} {asset.market}: {saved} verified")
