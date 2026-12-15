import { ChevronDown, Ellipsis, Plus, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useSignedInUser } from '../auth/context'
import {
  bottomBarDestinations,
  canQuickRegister,
  profileDestinations,
  sectionGroups,
  standaloneDestinations,
  type Destination,
  type NavigationGroup,
} from '../navigation'
import { useData } from '../state/context'
import { CatalogGate } from './CatalogGate'
import { ExpenseForm } from './ExpenseForm'
import { Logo } from './Logo'
import { SignOutButton } from './SignOutButton'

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
      className={`flex h-10 items-center gap-3 rounded-xl px-3 text-[0.95rem] transition-colors duration-150 ${
        current
          ? 'bg-surface font-semibold text-ink shadow-card'
          : 'font-medium text-ink-2 hover:bg-[color-mix(in_oklab,var(--ink)_6%,transparent)] hover:text-ink'
      }`}
    >
      <Icon size={18} strokeWidth={2} aria-hidden="true" />
      {destination.name}
    </Link>
  )
}

/** The id that ties a section's toggle to the list it opens. */
const sectionId = (title: string) => `sidebar-section-${title.normalize('NFD').replace(/[^A-Za-z]/g, '').toLowerCase()}`

function sectionContainingPath(groups: NavigationGroup[], pathname: string): string | null {
  for (const group of groups) {
    if (group.title && group.destinations.some((destination) => isCurrent(destination, pathname))) {
      return group.title
    }
  }
  return null
}

function Sidebar() {
  const { user } = useSignedInUser()
  const { pathname } = useLocation()
  const [openSection, setOpenSection] = useState<string | null>(() =>
    sectionContainingPath(sectionGroups, pathname),
  )
  const [profileOpen, setProfileOpen] = useState(false)

  useEffect(() => {
    setOpenSection(sectionContainingPath(sectionGroups, pathname))
    setProfileOpen(false)
  }, [pathname])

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
    <aside className="sticky top-0 z-30 hidden h-dvh flex-col overflow-y-auto border-r border-line px-4 pb-4 pt-5 lg:flex">
      <div className="px-2">
        <Logo />
      </div>
      <nav aria-label="Secciones" className="mt-6 flex-1 space-y-1">
        <ul className="space-y-0">
          {standaloneDestinations.map((destination) => (
            <li key={destination.path}>
              <SidebarLink destination={destination} />
            </li>
          ))}
        </ul>
        {sectionGroups.map((group) => {
          const title = group.title as string
          const isOpen = openSection === title
          return (
            <div key={title}>
              <button
                type="button"
                onClick={() => setOpenSection(isOpen ? null : title)}
                aria-expanded={isOpen}
                aria-controls={sectionId(title)}
                className="flex h-10 w-full items-center justify-between rounded-xl px-3 text-[0.95rem] font-medium text-ink-2 transition-colors duration-150 hover:bg-[color-mix(in_oklab,var(--ink)_6%,transparent)] hover:text-ink"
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
                <ul id={sectionId(title)} className="space-y-0 overflow-hidden" inert={!isOpen}>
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
      <div className="relative border-t border-line px-1 pt-3">
        <button
          type="button"
          onClick={() => setProfileOpen((open) => !open)}
          aria-expanded={profileOpen}
          aria-controls="sidebar-profile"
          className="flex h-10 w-full items-center gap-2 rounded-xl px-2 text-left text-[0.87rem] text-ink-2 transition-colors duration-150 hover:bg-[color-mix(in_oklab,var(--ink)_6%,transparent)] hover:text-ink"
          title={user.email}
        >
          <span className="min-w-0 flex-1 truncate">
            <span className="sr-only">Sesión iniciada como </span>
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
              <ul className="space-y-0">
                {profileDestinations.map((destination) => (
                  <li key={destination.path}>
                    <SidebarLink destination={destination} exact />
                  </li>
                ))}
              </ul>
              <div className="my-1 border-t border-line" />
              <SignOutButton
                iconSize={18}
                className="flex h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-[0.95rem] font-medium text-ink-2 transition-colors duration-150 hover:bg-[color-mix(in_oklab,var(--ink)_6%,transparent)] hover:text-ink disabled:opacity-70"
              />
            </div>
          </>
        )}
      </div>
    </aside>
  )
}

function BottomBarLink({ destination }: { destination: Destination }) {
  const Icon = destination.icon
  return (
    <NavLink
      to={destination.path}
      className={({ isActive }) =>
        `flex h-full flex-col items-center justify-center gap-1 text-[0.72rem] ${
          isActive ? 'font-semibold text-ink' : 'font-medium text-ink-3'
        }`
      }
    >
      <Icon size={21} strokeWidth={2} aria-hidden="true" />
      {destination.name}
    </NavLink>
  )
}

function BottomBar() {
  const { openForm } = useData()
  const showQuickRegister = canQuickRegister(useLocation().pathname)
  return (
    <nav
      data-bottom-bar=""
      aria-label="Secciones"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <div className="mx-auto grid h-16 max-w-xl grid-cols-5 items-stretch group-has-data-first-account/shell:grid-cols-4">
        {bottomBarDestinations.left.map((destination) => (
          <BottomBarLink key={destination.path} destination={destination} />
        ))}
        {showQuickRegister ? (
          <div className="flex items-center justify-center group-has-data-first-account/shell:hidden">
            <button
              type="button"
              onClick={openForm}
              aria-label="Registrar gasto"
              className="grid size-13 -translate-y-3 place-items-center rounded-full bg-primary text-on-primary shadow-float transition-transform duration-150 active:scale-95"
            >
              <Plus size={26} strokeWidth={2.4} aria-hidden="true" />
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-center" />
        )}
        {bottomBarDestinations.right.map((destination) => (
          <BottomBarLink key={destination.path} destination={destination} />
        ))}
        <BottomBarLink destination={{ path: '/menu', name: 'Más', icon: Ellipsis }} />
      </div>
    </nav>
  )
}

function Notice() {
  const { notice, dismissNotice } = useData()

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(dismissNotice, 7000)
    return () => window.clearTimeout(timer)
  }, [notice, dismissNotice])

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-24 z-30 flex justify-center lg:inset-x-auto lg:bottom-8 lg:right-8"
    >
      {notice && (
        <div className="pointer-events-auto flex max-w-md items-start gap-3 rounded-2xl bg-primary py-3 pl-4 pr-2 text-[0.95rem] text-on-primary shadow-float">
          <p className="py-0.5">{notice}</p>
          <button
            type="button"
            onClick={dismissNotice}
            aria-label="Cerrar aviso"
            className="grid size-7 shrink-0 place-items-center rounded-full opacity-70 hover:opacity-100 focus-visible:outline-on-primary"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      )}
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
        <header className="flex h-14 items-center px-4 sm:px-6 lg:hidden">
          <Logo />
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
                Registrar gasto
              </button>
            </div>
          )}
          <main className="w-full px-4 pb-28 pt-2 sm:px-6 lg:px-10 lg:pb-14 lg:pt-9">
            <CatalogGate>
              <Outlet />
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
