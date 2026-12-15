import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

interface Props {
  id: string
  title: string
  /** Link to the screen that manages the information summarized by this card. */
  link?: { to: string; text: string }
  summary?: boolean
  children: ReactNode
}

export function Card({ id, title, link, summary, children }: Props) {
  return (
    <section
      aria-labelledby={`${id}-title`}
      className={`rounded-card border p-5 shadow-card lg:p-6 ${
        summary ? 'border-primary/15 bg-summary' : 'border-line bg-surface'
      }`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id={`${id}-title`} className="text-[1.08rem] font-semibold tracking-[-0.01em]">
          {title}
        </h2>
        {link && (
          <Link
            to={link.to}
            className="-mr-1 inline-flex shrink-0 items-center gap-0.5 rounded-md text-[0.9rem] font-semibold text-primary transition-colors duration-150 hover:text-ink"
          >
            {link.text}
            <ChevronRight size={16} aria-hidden="true" />
          </Link>
        )}
      </div>
      {children}
    </section>
  )
}
