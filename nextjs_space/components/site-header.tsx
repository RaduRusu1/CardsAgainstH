import Link from 'next/link'
import { ThemeToggle } from '@/components/theme-toggle'

export function SiteHeader({ children }: { children?: React.ReactNode }) {
  return (
    <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2 px-4 py-3">
      <Link href="/" className="rounded font-display text-xl font-extrabold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        Card Table
      </Link>
      <div className="flex items-center gap-1">
        {children}
        <ThemeToggle />
      </div>
    </header>
  )
}
