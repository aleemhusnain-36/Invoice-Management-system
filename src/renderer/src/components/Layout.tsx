import { NavLink, useNavigate } from 'react-router-dom'
import { ReactNode, useRef, useState, useEffect } from 'react'
import { getToken } from '../lib/useSession'
import AppLogo from './AppLogo'

type SearchInvoiceRow = {
  id: number
  invoice_number: string
  client_name_snapshot: string
  invoice_date: string
  grand_total?: number
}

type SearchPersonRow = {
  id: number
  name: string
  phone?: string
}

const links = [
  { to: '/', label: 'Dashboard' },
  { to: '/account', label: 'Account' },
  { to: '/company', label: 'Company' },
  { to: '/invoices', label: 'Invoices' },
  { to: '/persons', label: 'Persons' },
  { to: '/transactions', label: 'Transactions' },
  { to: '/finance', label: 'Finance' },
  { to: '/analytics', label: 'AI Insights' },
  { to: '/backup', label: 'Backup' }
]

export default function Layout({
  user,
  onLogout,
  children
}: {
  user: { username: string; role: string }
  onLogout: () => void
  children: ReactNode
}) {
  const [q, setQ] = useState('')
  const [results, setResults] = useState<{ invoices: SearchInvoiceRow[]; persons: SearchPersonRow[] } | null>(null)
  const [theme, setTheme] = useState('dark')
  const nav = useNavigate()
  const tRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const savedTheme = localStorage.getItem('theme') || 'dark'
    setTheme(savedTheme)
    document.body.className = savedTheme + '-theme'
  }, [])

  const toggleTheme = () => {
    const newTheme = theme === 'dark' ? 'light' : 'dark'
    setTheme(newTheme)
    localStorage.setItem('theme', newTheme)
    document.body.className = newTheme + '-theme'
  }

  const onSearch = (v: string) => {
    setQ(v)
    if (tRef.current) clearTimeout(tRef.current)
    if (!v.trim()) {
      setResults(null)
      return
    }
    tRef.current = setTimeout(async () => {
      const tok = getToken()
      if (!tok) return
      const r = await window.api.search.global(tok, v)
      if (r.ok && r.invoices && r.persons) {
        setResults({
          invoices: r.invoices as SearchInvoiceRow[],
          persons: r.persons as SearchPersonRow[]
        })
      }
    }, 200)
  }

  return (
    <div className="layout">
      <aside className="sidebar no-print">
        <div className="sidebar-brand sidebar-brand-row">
          <AppLogo size={36} />
          <span>Umer&apos;s Invoice Manager</span>
        </div>
        <nav>
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')} end={l.to === '/'}>
              {l.label}
            </NavLink>
          ))}
          {user.role === 'admin' && (
            <NavLink to="/users" className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
              Users
            </NavLink>
          )}
        </nav>
        <div className="sidebar-footer">
          <div>{user.username}</div>
          <div style={{ fontSize: '0.75rem' }}>{user.role}</div>
          <button type="button" className="btn btn-ghost" style={{ marginTop: '0.5rem', width: '100%' }} onClick={() => void onLogout()}>
            Sign out
          </button>
        </div>
      </aside>
      <div className="main">
        <header className="topbar no-print">
          <div className="search-global" style={{ position: 'relative' }}>
            <input
              placeholder="Search invoices, clients, amounts…"
              value={q}
              onChange={(e) => onSearch(e.target.value)}
              onBlur={() => setTimeout(() => setResults(null), 200)}
            />
            {results && (results.invoices.length > 0 || results.persons.length > 0) && (
              <div className="search-results">
                {results.invoices.map((inv) => (
                  <button
                    key={inv.id}
                    type="button"
                    onClick={() => {
                      nav(`/invoices/${inv.id}`)
                      setResults(null)
                      setQ('')
                    }}
                  >
                    Invoice #{inv.invoice_number} — {inv.client_name_snapshot} — {inv.invoice_date}
                  </button>
                ))}
                {results.persons.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      nav('/persons')
                      setResults(null)
                    }}
                  >
                    Person: {p.name}
                    {p.phone ? ` — ${p.phone}` : ''}
                  </button>
                ))}
              </div>
            )}
          </div>
          <button type="button" className="btn btn-ghost" onClick={toggleTheme} style={{ marginLeft: '1rem' }}>
            {theme === 'dark' ? '☀️ Light' : '🌙 Dark'}
          </button>
        </header>
        <div className="content">{children}</div>
        <footer className="app-footer no-print">Developed by Aleem</footer>
      </div>
    </div>
  )
}
