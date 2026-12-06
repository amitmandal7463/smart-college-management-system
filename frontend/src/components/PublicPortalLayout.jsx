import { ArrowUpRight } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'

const collegeName = 'Lakshmi Narain College of Technology Excellence, Bhopal'

export default function PublicPortalLayout({ children }) {
  const { pathname } = useLocation()
  const isActivationPage = pathname === '/activate'
  const landingPath = pathname === '/' ? '/' : '/login'

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#070B14] text-slate-100 selection:bg-[#00F5D4]/25 selection:text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[34rem] bg-[radial-gradient(ellipse_at_top,rgba(0,245,212,0.08),transparent_62%)]"
      />
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#070B14]/75 backdrop-blur-md">
        <div className="mx-auto flex min-h-[76px] max-w-7xl items-center justify-between gap-5 px-5 sm:px-8">
          <Link to="/" className="flex min-w-0 items-center gap-3" aria-label="LNCTE Smart Campus home">
            <svg aria-hidden="true" viewBox="0 0 40 40" className="h-10 w-10 shrink-0">
              <path d="M20 2.8 36 12v16L20 37.2 4 28V12L20 2.8Z" fill="rgba(0,245,212,.08)" stroke="#00F5D4" strokeWidth="1.3" />
              <path d="M20 9.5 29 14.7v10.6l-9 5.2-9-5.2V14.7l9-5.2Z" fill="none" stroke="rgba(255,255,255,.72)" strokeWidth="1" />
              <path d="M20 15v10m-5-7.5h10" stroke="#00F5D4" strokeLinecap="round" strokeWidth="1.7" />
            </svg>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold tracking-tight text-white sm:text-base">LNCTE Smart Campus</span>
              <span className="hidden truncate text-[11px] text-slate-400 sm:block">{collegeName}</span>
            </span>
          </Link>

          <nav aria-label="Main navigation" className="flex shrink-0 items-center gap-3 sm:gap-6">
            <Link to={`${landingPath}#portals`} className="hidden text-sm text-slate-400 transition hover:text-white sm:inline">Portals</Link>
            <Link to={`${landingPath}#capabilities`} className="hidden text-sm text-slate-400 transition hover:text-white md:inline">Capabilities</Link>
            <Link
              to={isActivationPage ? '/login' : '/activate'}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-[#00F5D4]/50 hover:text-[#00F5D4] sm:px-3.5 sm:text-sm"
            >
              {isActivationPage ? 'Sign in' : 'Activate Account'}
              <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </nav>
        </div>
      </header>

      <div className="relative z-10">{children}</div>

      <footer className="relative z-10 border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col gap-1 px-5 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span>LNCTE Smart Campus · Bhopal</span>
          <span>Academic year 2026–27 · Secure role-based access</span>
        </div>
      </footer>
    </div>
  )
}
