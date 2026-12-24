import { deferredScreen } from './components/screen/deferredScreen'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { GuestOnly, RequireSession, SessionGate } from './auth/routes'
import { useAmountsHidden } from './lib/amountVisibility'
import { AppShell } from './components/AppShell'
import { AccountCreate } from './pages/AccountCreate'
import { AccountDelete } from './pages/AccountDelete'
import { AccountEdit } from './pages/AccountEdit'
import { AccountStatement } from './pages/AccountStatement'
import { Accounts } from './pages/Accounts'
import { BudgetCreate } from './pages/BudgetCreate'
import { BudgetDelete } from './pages/BudgetDelete'
import { BudgetEdit } from './pages/BudgetEdit'
import { Budgets } from './pages/Budgets'
import { Categories } from './pages/Categories'
import { CategoryArchive } from './pages/CategoryArchive'
import { CategoryCreate } from './pages/CategoryCreate'
import { CategoryEdit } from './pages/CategoryEdit'
import { Dashboard } from './pages/Dashboard'
import { ExpenseCreate } from './pages/ExpenseCreate'
import { ExpenseDelete } from './pages/ExpenseDelete'
import { ExpenseEdit } from './pages/ExpenseEdit'
import { IncomeCreate } from './pages/IncomeCreate'
import { IncomeSourceArchive } from './pages/IncomeSourceArchive'
import { IncomeSourceCreate } from './pages/IncomeSourceCreate'
import { IncomeSourceEdit } from './pages/IncomeSourceEdit'
import { IncomeSources } from './pages/IncomeSources'
import { IncomeDelete } from './pages/IncomeDelete'
import { IncomeEdit } from './pages/IncomeEdit'
import { ForgotPassword } from './pages/ForgotPassword'
import { Login } from './pages/Login'
import { Logout } from './pages/Logout'
import { Menu } from './pages/Menu'
import { Movements } from './pages/Movements'
import { OccurrenceCancel } from './pages/OccurrenceCancel'
import { OccurrenceConfirm } from './pages/OccurrenceConfirm'
import { PendingCancel } from './pages/PendingCancel'
import { RecurringPaymentCreate } from './pages/RecurringPaymentCreate'
import { RecurringPaymentDelete } from './pages/RecurringPaymentDelete'
import { RecurringPaymentEdit } from './pages/RecurringPaymentEdit'
import { RecurringPayments } from './pages/RecurringPayments'
import { Register } from './pages/Register'
import { ResetPassword } from './pages/ResetPassword'
import { TransferCreate } from './pages/TransferCreate'
import { TransferDelete } from './pages/TransferDelete'
import { TransferEdit } from './pages/TransferEdit'
import { UnderConstruction } from './pages/UnderConstruction'

const investments = () => import('./pages/investmentScreens')
const settings = () => import('./pages/settingsScreens')

const AssetPrice = deferredScreen(async () => (await investments()).AssetPrice)
const Crypto = deferredScreen(async () => (await investments()).Crypto)
const InvestmentsDashboard = deferredScreen(async () => (await investments()).InvestmentsDashboard)
const InvestmentsPerformance = deferredScreen(async () => (await investments()).InvestmentsPerformance)
function InvestmentEntry() {
  const { search } = useLocation()
  const params = new URLSearchParams(search)
  return params.has('tab') || params.has('range')
    ? <Navigate to={'/investments/securities' + search} replace />
    : <InvestmentsDashboard />
}

const Securities = deferredScreen(async () => (await investments()).Securities)
const Trade = deferredScreen(async () => (await investments()).Trade)
const TransactionDelete = deferredScreen(async () => (await investments()).TransactionDelete)
const TransactionEdit = deferredScreen(async () => (await investments()).TransactionEdit)

const ChangePassword = deferredScreen(async () => (await settings()).ChangePassword)
const Integrations = deferredScreen(async () => (await settings()).Integrations)
const Settings = deferredScreen(async () => (await settings()).Settings)
const UserDelete = deferredScreen(async () => (await settings()).UserDelete)

export default function App() {
  // Plain functions format the amounts all over the screens. Subscribing here renders every
  // screen again when the choice changes, without losing the state of any of them.
  useAmountsHidden()
  return (
    <Routes>
      <Route element={<SessionGate />}>
        <Route element={<GuestOnly />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Route>
        <Route path="/logout" element={<Logout />} />
        {/* Open with or without a session: a mailed link must work on any browser. */}
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password/:token" element={<ResetPassword />} />
        <Route element={<RequireSession />}>
          <Route element={<AppShell />}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/menu" element={<Menu />} />
            <Route path="/accounts" element={<Accounts />} />
            <Route path="/accounts/create" element={<AccountCreate />} />
            <Route path="/accounts/:id/edit" element={<AccountEdit />} />
            <Route path="/accounts/:id/delete" element={<AccountDelete />} />
            <Route path="/movements" element={<Movements />} />
            <Route path="/accounts/:id/statement" element={<AccountStatement />} />
            <Route path="/expenses" element={<Movements view="expense" />} />
            <Route path="/expenses/create" element={<ExpenseCreate />} />
            <Route path="/expenses/:id/edit" element={<ExpenseEdit />} />
            <Route path="/expenses/:id/delete" element={<ExpenseDelete />} />
            <Route path="/investments/dashboard" element={<InvestmentEntry />} />
            <Route path="/investments/securities" element={<Securities />} />
            <Route path="/investments/summary" element={<InvestmentsDashboard />} />
            <Route path="/investments/performance" element={<InvestmentsPerformance />} />
            <Route path="/investments/assets/:id/price" element={<AssetPrice />} />
            <Route path="/investments/positions" element={<Navigate to="/investments/securities?tab=activos" replace />} />
            <Route path="/investments/crypto" element={<Crypto />} />
            <Route path="/investments/transactions/buy" element={<Trade kind="buy" />} />
            <Route path="/investments/transactions/sell" element={<Trade kind="sell" />} />
            <Route path="/investments/transactions/dividend" element={<Trade kind="dividend" />} />
            <Route path="/savings/projection" element={<Navigate to="/accounts" replace />} />
            <Route path="/investments/projection" element={<Navigate to="/investments/dashboard" replace />} />
            <Route path="/transfers" element={<Movements view="transfer" />} />
            <Route path="/transfers/create" element={<TransferCreate />} />
            <Route path="/transfers/:id/edit" element={<TransferEdit />} />
            <Route path="/transfers/:id/delete" element={<TransferDelete />} />
            <Route path="/investments/transactions" element={<Movements view="investments" />} />
            <Route path="/investments/transactions/:id/edit" element={<TransactionEdit />} />
            <Route path="/investments/transactions/:id/delete" element={<TransactionDelete />} />
            <Route path="/budgets" element={<Budgets />} />
            <Route path="/budgets/create" element={<BudgetCreate />} />
            <Route path="/budgets/:id/edit" element={<BudgetEdit />} />
            <Route path="/budgets/:id/delete" element={<BudgetDelete />} />
            <Route path="/categories" element={<Categories />} />
            <Route path="/categories/create" element={<CategoryCreate />} />
            <Route path="/categories/:id/edit" element={<CategoryEdit />} />
            <Route path="/categories/:id/archive" element={<CategoryArchive />} />
            <Route path="/income-sources" element={<IncomeSources />} />
            <Route path="/income-sources/create" element={<IncomeSourceCreate />} />
            <Route path="/income-sources/:id/edit" element={<IncomeSourceEdit />} />
            <Route path="/income-sources/:id/archive" element={<IncomeSourceArchive />} />
            <Route path="/recurring-payments" element={<RecurringPayments />} />
            <Route path="/recurring-payments/create" element={<RecurringPaymentCreate />} />
            <Route path="/recurring-payments/occurrences/:id/confirm" element={<OccurrenceConfirm />} />
            <Route path="/recurring-payments/occurrences/:id/cancel" element={<OccurrenceCancel />} />
            <Route path="/recurring-payments/:id/edit" element={<RecurringPaymentEdit />} />
            <Route path="/recurring-payments/:id/delete" element={<RecurringPaymentDelete />} />
            <Route path="/recurring-payments/:id/cancel-pending" element={<PendingCancel />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/incomes" element={<Movements view="income" />} />
            <Route path="/incomes/create" element={<IncomeCreate />} />
            <Route path="/incomes/:id/edit" element={<IncomeEdit />} />
            <Route path="/incomes/:id/delete" element={<IncomeDelete />} />
            <Route path="/settings/integrations" element={<Integrations />} />
            <Route path="/profile/change-password" element={<ChangePassword />} />
            <Route path="/profile/delete" element={<UserDelete />} />
            <Route path="*" element={<UnderConstruction />} />
          </Route>
        </Route>
      </Route>
    </Routes>
  )
}
