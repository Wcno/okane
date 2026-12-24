import { ChevronDown, Ellipsis, Plus, X } from 'lucide-react'
import { Suspense, useEffect, useRef, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { useSignedInUser } from '../auth/context'
import { maskAmountsIn } from '../lib/amountVisibility'
import {
  bottomBarDestinations,
  canQuickRegister,
  profileDestinations,
  sectionGroups,
  standaloneDestinations,
  type Destination,
} from '../navigation'
import { useData } from '../state/context'
import { AmountsToggle } from './AmountsToggle'
import { CatalogGate } from './CatalogGate'
import { ExpenseForm } from './ExpenseForm'
import { Logo } from './Logo'
import { SignOutButton } from './SignOutButton'
import { t } from '../i18n/t'

/** Whether the route on screen is the destination, below it or another route of the same screen. */
const isCurrent = (destination: Destination, pathname: string) =>
  [destination.path, ...(destination.alsoActiveOn ?? [])].some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  )

/** A sidebar link; `exact` marks it only on its own path, as profile links nest (/settings, /settings/integrations). */
function SidebarLink({ destination, exact = false }: { destination: Destination; exact?: boolean }) {
  const Icon = destination.icon
  const { pathname } = useLocation()
  const current = exact ? pathname === destination.path : isCurrent(destination, pathname)
  return (
    <Link
      to={destination.path}
      aria-current={current ? 'page' : undefined}
      className={`flex h-10 items-center gap-3 rounded-xl focus-visible:-outline-offset-2 px-3 text-[0.95rem] transition-colors duration-150 ${
        current
          ? 'bg-primary font-bold text-on-primary focus-visible:outline-on-primary'
          : 'font-medium text-ink-2 hover:bg-white/10 hover:text-ink'
      }`}
    >
      <Icon size={18} className={current ? undefined : destination.iconClassName} strokeWidth={2} aria-hidden="true" />
      {destination.name}
    </Link>
  )
}

/** The id that ties a section's toggle to the list it opens. */
const sectionId = (title: string) => `sidebar-section-${title.normalize('NFD').replace(/[^A-Za-z]/g, '').toLowerCase()}`

function ProfileMenu() {
  const { user } = useSignedInUser()
  const [profileOpen, setProfileOpen] = useState(false)

  // Escape closes the profile popover, as a click outside it does.
  useEffect(() => {
    if (!profileOpen) return
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setProfileOpen(false)
    }
    document.addEventListener('keydown', close)
    return () => document.removeEventListener('keydown', close)
  }, [profileOpen])

  return (
    <div className="relative border-t border-line px-1 pt-3">
      <button
        type="button"
        onClick={() => setProfileOpen(!profileOpen)}
        aria-expanded={profileOpen}
        aria-controls="sidebar-profile"
        className="flex h-10 w-full items-center gap-2 rounded-xl px-2 text-left text-[0.87rem] text-ink-2 transition-colors duration-150 hover:bg-white/10 hover:text-ink"
        title={user.email}
      >
        <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-white/15 text-base font-bold text-primary uppercase">
          {user.email[0]}
        </span>
        <span className="min-w-0 flex-1 truncate">
          <span className="sr-only">{t('Sesión iniciada como')} </span>
          {user.email}
        </span>
        <ChevronDown
          size={16}
          strokeWidth={2}
          aria-hidden="true"
          className={`shrink-0 transition-transform duration-200 ${profileOpen ? 'rotate-180' : ''}`}
        />
      </button>
      {profileOpen && (
        <>
          <div
            className="fixed inset-0 z-10"
            aria-hidden="true"
            onClick={() => setProfileOpen(false)}
          />
          <div
            id="sidebar-profile"
            className="absolute bottom-full left-1 right-1 z-20 mb-2 rounded-xl border border-line bg-surface p-2 shadow-float"
          >
            <ul className="space-y-1">
              {profileDestinations.map((destination) => (
                <li key={destination.path}>
                  <SidebarLink destination={destination} exact />
                </li>
              ))}
            </ul>
            <div className="my-1 border-t border-line" />
            <SignOutButton
              iconSize={18}
              className="flex h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-[0.95rem] font-medium text-ink-2 transition-colors duration-150 hover:bg-white/10 hover:text-ink disabled:opacity-70"
            />
          </div>
        </>
      )}
    </div>
  )
}

function Sidebar() {
  const { pathname } = useLocation()
  const [collapsed, setCollapsed] = useState<string[]>([])

  return (
    <aside className="sidebar sticky top-0 z-30 hidden h-dvh flex-col overflow-y-auto border-r border-line px-4 pb-4 pt-5 lg:flex">
      <div className="flex items-center justify-between pl-3 pt-1">
        <Logo />
        <AmountsToggle className="hover:bg-white/10 focus-visible:-outline-offset-2" />
      </div>
      <nav aria-label={t('Secciones')} className="mt-8 flex-1 space-y-5 pb-6">
        <ul className="space-y-1">
          {standaloneDestinations.map((destination) => (
            <li key={destination.path}>
              <SidebarLink destination={destination} />
            </li>
          ))}
        </ul>
        {sectionGroups.map((group) => {
          const title = group.title as string
          const isOpen = !collapsed.includes(title)
          return (
            <div key={title}>
              <button
                type="button"
                onClick={() => setCollapsed(isOpen ? [...collapsed, title] : collapsed.filter((item) => item !== title))}
                aria-expanded={isOpen}
                aria-controls={sectionId(title)}
                className="flex h-10 w-full items-center justify-between rounded-xl px-3 text-[0.82rem] font-bold tracking-[0.06em] text-primary uppercase transition-colors duration-150 hover:bg-white/10 hover:text-ink"
              >
                <span>{title}</span>
                <ChevronDown
                  size={18}
                  strokeWidth={2}
                  aria-hidden="true"
                  className={`transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                />
              </button>
              <div
                className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                  isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                }`}
              >
                {/* A closed section stays mounted for its animation; inert keeps its links out of the
                    tab order and the accessibility tree, which aria-hidden alone does not. */}
                <ul
                  id={sectionId(title)}
                  className="-mx-1 space-y-1 overflow-hidden px-1"
                  inert={!isOpen}
                  aria-hidden={!isOpen}
                >
                  {group.destinations.map((destination) => (
                    <li key={destination.path}>
                      <SidebarLink destination={destination} />
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )
        })}
      </nav>
      <ProfileMenu key={pathname} />
    </aside>
  )
}

function BottomBarLink({ destination, current }: { destination: Destination; current: boolean }) {
  const Icon = destination.icon
  return (
    <Link
      to={destination.path}
      aria-current={current ? 'page' : undefined}
      className={`flex h-full flex-col items-center justify-center gap-0.5 text-[0.76rem] focus-visible:-outline-offset-2 ${
        current ? 'font-bold text-primary' : 'font-medium text-ink-3'
      }`}
    >
      <span className={`grid h-7 w-12 place-items-center rounded-full ${current ? 'bg-primary text-on-primary' : ''}`}>
        <Icon size={20} className={current ? undefined : destination.iconClassName} strokeWidth={current ? 2.5 : 2} aria-hidden="true" />
      </span>
      {destination.name}
    </Link>
  )
}

function BottomBar() {
  const { openForm } = useData()
  const { pathname } = useLocation()
  const showQuickRegister = canQuickRegister(pathname)
  const moreActive = ![...bottomBarDestinations.left, ...bottomBarDestinations.right].some((item) =>
    isCurrent(item, pathname),
  )
  return (
    <nav
      data-bottom-bar=""
      aria-label={t('Secciones')}
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <div className={`mx-auto grid h-16 max-w-xl items-stretch ${showQuickRegister ? 'grid-cols-5 group-has-data-first-account/shell:grid-cols-4' : 'grid-cols-4'}`}>
        {bottomBarDestinations.left.map((destination) => (
          <BottomBarLink key={destination.path} destination={destination} current={isCurrent(destination, pathname)} />
        ))}
        {showQuickRegister && (
          <div className="flex items-center justify-center group-has-data-first-account/shell:hidden">
            <button
              type="button"
              onClick={openForm}
              aria-label={t('Registrar gasto')}
              className="grid size-13 -translate-y-3 place-items-center rounded-full border-4 border-surface bg-primary text-on-primary shadow-float transition-transform duration-150 active:scale-95"
            >
              <Plus size={26} strokeWidth={2.4} aria-hidden="true" />
            </button>
          </div>
        )}
        {bottomBarDestinations.right.map((destination) => (
          <BottomBarLink key={destination.path} destination={destination} current={isCurrent(destination, pathname)} />
        ))}
        <BottomBarLink current={moreActive} destination={{ path: '/menu', name: t('Más'), icon: Ellipsis }} />
      </div>
    </nav>
  )
}

/** How long a notice stays on screen, and the least it keeps once the pointer or focus leaves it. */
const NOTICE_MS = 7000
const NOTICE_RESUME_MS = 2000

/**
 * One notice. Its countdown pauses while the pointer is over it or the keyboard is inside it,
 * and resumes with what was left. Keyed by the text, so a new notice starts with a fresh count.
 */
function NoticeToast({ text, onDismiss }: { text: string; onDismiss: () => void }) {
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const remaining = useRef(NOTICE_MS)
  const paused = hovered || focused

  useEffect(() => {
    if (paused) return
    const startedAt = Date.now()
    const timer = window.setTimeout(onDismiss, remaining.current)
    return () => {
      window.clearTimeout(timer)
      remaining.current = Math.max(NOTICE_RESUME_MS, remaining.current - (Date.now() - startedAt))
    }
  }, [paused, onDismiss])

  return (
    <div
      data-paused={paused ? '' : undefined}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false)
      }}
      className="pointer-events-auto flex max-w-md items-start gap-3 rounded-2xl bg-primary py-3 pl-4 pr-2 text-[0.95rem] text-on-primary shadow-float"
    >
      <p className="py-0.5">{maskAmountsIn(text)}</p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label={t('Cerrar aviso')}
        className="grid size-7 shrink-0 place-items-center rounded-full opacity-70 hover:opacity-100 focus-visible:outline-on-primary"
      >
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  )
}

function Notice() {
  const { notice, dismissNotice } = useData()

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-24 z-30 flex justify-center lg:inset-x-auto lg:bottom-8 lg:right-8"
    >
      {notice && <NoticeToast key={notice} text={notice} onDismiss={dismissNotice} />}
    </div>
  )
}

export function AppShell() {
  const { openForm } = useData()
  const showQuickRegister = canQuickRegister(useLocation().pathname)
  return (
    <div className="group/shell min-h-dvh lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <Sidebar />
      <div className="relative min-w-0">
        <header className="flex h-14 items-center justify-between pl-4 pr-1.5 sm:pl-6 sm:pr-3.5 lg:hidden">
          <Logo />
          <AmountsToggle className="hover:bg-surface-2" />
        </header>
        <div className="relative mx-auto w-full max-w-[1180px]">
          {showQuickRegister && (
            <div className="absolute right-10 top-9 z-10 hidden group-has-data-first-account/shell:hidden lg:block">
              <button
                type="button"
                onClick={openForm}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-primary pl-3.5 pr-4.5 text-[0.95rem] font-semibold text-on-primary transition-transform duration-150 hover:-translate-y-px active:translate-y-0"
              >
                <Plus size={18} strokeWidth={2.4} aria-hidden="true" />
                {t('Registrar gasto')}
              </button>
            </div>
          )}
          <main className="w-full px-4 pb-28 pt-2 sm:px-6 lg:px-10 lg:pb-14 lg:pt-9">
            <CatalogGate>
              <Suspense fallback={<p role="status" className="text-ink-2">{t('Cargando la pantalla…')}</p>}>
                <Outlet />
              </Suspense>
            </CatalogGate>
          </main>
        </div>
      </div>
      <BottomBar />
      <ExpenseForm />
      <Notice />
    </div>
  )
}
