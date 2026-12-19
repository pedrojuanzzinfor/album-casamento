import { useEffect } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { COUPLE_NAMES } from '../lib/config'
import { ConfigBanner } from './ConfigBanner'

export function Layout() {
  const { pathname } = useLocation()
  const bare = pathname === '/telao'

  useEffect(() => {
    document.title = `Álbum · ${COUPLE_NAMES}`
  }, [])

  if (bare) {
    return (
      <div className="app-shell app-shell-bare">
        <ConfigBanner />
        <Outlet />
      </div>
    )
  }

  return (
    <div className="app-shell">
      <ConfigBanner />
      <header className="site-header">
        <Link to="/" className="brand-mark">
          {COUPLE_NAMES}
        </Link>
      </header>
      <main>
        <Outlet />
      </main>
      <footer className="site-footer">Obrigado por fazer parte deste dia ♥</footer>
    </div>
  )
}
