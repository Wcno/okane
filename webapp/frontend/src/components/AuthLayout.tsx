import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import bay from '../panama-bay.webp'
import { Logo } from './Logo'

/** Keep the form in reach on phones and give the illustration its own column on larger screens. */
export function AuthLayout({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  useDocumentTitle(title)
  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr] bg-surface p-3 lg:grid-cols-2 lg:grid-rows-1 lg:p-5">
      <header className="relative isolate overflow-hidden rounded-card bg-page lg:min-h-[38rem]">
        <img
          src={bay}
          alt=""
          className="absolute inset-0 -z-10 size-full object-cover object-[60%_68%] saturate-50 dark:invert dark:grayscale dark:opacity-75 lg:object-center"
        />
        <div className="flex h-[clamp(9rem,24svh,15rem)] items-start justify-center pt-5 sm:pt-7 lg:h-auto lg:flex-col lg:p-[clamp(2.5rem,min(4.5vw,8vh),6rem)]">
          <Logo />
          <p className="mt-[clamp(3rem,9vh,8rem)] hidden max-w-[16ch] text-[clamp(2.6rem,min(3.9vw,7vh),5rem)] font-semibold leading-[1.06] tracking-[-0.035em] text-balance lg:block">
            Tus finanzas en un solo lugar.
          </p>
        </div>
      </header>
      <main className="mx-auto w-full min-w-0 max-w-[30rem] px-3 py-8 sm:py-12 lg:self-center lg:px-5">
        <h1 className="text-[1.95rem] font-semibold leading-tight tracking-[-0.025em] lg:text-[2.35rem]">{title}</h1>
        {intro && <p className="mt-2 text-ink-2 wrap-anywhere">{intro}</p>}
        <div className="mt-7">{children}</div>
      </main>
    </div>
  )
}

/** Link between login and registration that keeps the screen the visitor asked for. */
export function AuthSwitch({
  question,
  to,
  state,
  children,
}: {
  question: string
  to: string
  state: unknown
  children: ReactNode
}) {
  return (
    <p className="mt-7 border-t border-line pt-6 text-center text-ink-2">
      {question}{' '}
      <Link to={to} state={state} className="font-semibold text-ink underline decoration-line-strong hover:decoration-ink">
        {children}
      </Link>
    </p>
  )
}
