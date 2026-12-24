from investments.series import performance_series
from django.urls import path
from django.views.decorators.http import require_safe

from accounts import movements
from accounts import views as accounts
from erasure import views as erasure
from budgets import views as budgets
from dashboard import views as dashboard
from categories import views as categories
from expenses import views as expenses
from health.views import health
from investments import views as investments
from net_worth import views as net_worth
from transfers import views as transfers
from income_sources import views as income_sources
from incomes import views as incomes
from public_api import views as public_api
from recurring_payments import views as recurring_payments

# Paths match the ones webapp exposes, so forwarding never rewrites them.
# Internal calls from webapp that no browser route reaches (docs/contratos.md).
urlpatterns = [
    path("internal/users/me", erasure.erase_current_user),
    path("api/health", health),
    path("api/accounts", accounts.account_collection),
    path("api/accounts/<int:account_id>", accounts.account_detail),
    path("api/movements", movements.movement_collection),
    # The public API (`/api/v1`): webapp lets only the calls of docs/contratos.md through.
    path("api/v1/accounts", require_safe(accounts.account_collection)),
    path("api/v1/budgets", require_safe(budgets.budget_collection)),
    path("api/v1/categories", require_safe(categories.category_collection)),
    path("api/v1/movements", public_api.movement_collection),
    path("api/categories", categories.category_collection),
    path("api/categories/<int:category_id>", categories.category_detail),
    path("api/categories/<int:category_id>/archive", categories.category_archive),
    path("api/accounts/<int:account_id>/statement", accounts.account_statement),
    path("api/expenses", expenses.expense_collection),
    path("api/expenses/<int:expense_id>", expenses.expense_detail),
    path("api/investments/assets/manual", investments.manual_asset),
    path("api/investments/assets/search", investments.asset_search),
    path("api/investments/transactions", investments.transaction_collection),
    path("api/investments/transactions/buy", investments.buy),
    path("api/investments/transactions/sell", investments.sell),
    path("api/investments/transactions/dividend", investments.dividend),
    path("api/investments/transactions/<int:transaction_id>", investments.transaction_detail),
    path("api/investments/positions", investments.positions),
    path("api/investments/dashboard", investments.dashboard),
    path("api/investments/performance/series", performance_series),
    path("api/investments/performance", investments.performance),
    path("api/investments/projection", investments.projection),
    path("api/savings/projection", investments.savings_projection),
    path("api/investments/assets/<int:asset_id>/price", investments.asset_price),
    path("api/investments/assets/<int:asset_id>/price/refresh", investments.refresh_asset_price),
    path("api/transfers", transfers.transfer_collection),
    path("api/transfers/<int:transfer_id>", transfers.transfer_detail),

    path("api/dashboard", dashboard.dashboard),
    path("api/net-worth/history", net_worth.net_worth_history),
    path("api/budgets", budgets.budget_collection),
    path("api/budgets/<int:budget_id>", budgets.budget_detail),
    path("api/recurring-payments", recurring_payments.rule_collection),
    path("api/recurring-payments/<int:rule_id>", recurring_payments.rule_detail),
    path("api/recurring-payments/<int:rule_id>/cancel-pending", recurring_payments.rule_cancel_pending),
    path(
        "api/recurring-payments/occurrences/<int:occurrence_id>",
        recurring_payments.occurrence_detail,
    ),
    path(
        "api/recurring-payments/occurrences/<int:occurrence_id>/confirm",
        recurring_payments.occurrence_confirm,
    ),
    path(
        "api/recurring-payments/occurrences/<int:occurrence_id>/cancel",
        recurring_payments.occurrence_cancel,
    ),
    path("api/income-sources", income_sources.income_source_collection),
    path("api/income-sources/<int:source_id>", income_sources.income_source_detail),
    path("api/income-sources/<int:source_id>/archive", income_sources.income_source_archive),
    path("api/incomes", incomes.income_collection),
    path("api/incomes/<int:income_id>", incomes.income_detail),
]
