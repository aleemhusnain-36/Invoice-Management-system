import { useEffect, useState } from 'react'
import { getToken } from '../lib/useSession'
import { formatAED } from '../lib/money'

export default function FinancePage() {
  const token = getToken()!
  const [s, setS] = useState<{ totalRevenue: number; totalExpenses: number; netBalance: number; invoicesTotal: number } | null>(null)

  useEffect(() => {
    void (async () => {
      const r = await window.api.finance.summary(token)
      if (r.ok && r.totalRevenue != null)
        setS({
          totalRevenue: r.totalRevenue,
          totalExpenses: r.totalExpenses ?? 0,
          netBalance: r.netBalance ?? 0,
          invoicesTotal: r.invoicesTotal ?? 0
        })
    })()
  }, [token])

  return (
    <div>
      <h1 style={{ marginTop: 0 }}>Finance</h1>
      <div className="grid-3">
        <div className="stat">
          <div className="label">Total revenue (recorded)</div>
          <div className="value">{s ? formatAED(s.totalRevenue) : '—'}</div>
        </div>
        <div className="stat">
          <div className="label">Total expenses</div>
          <div className="value">{s ? formatAED(s.totalExpenses) : '—'}</div>
        </div>
        <div className="stat">
          <div className="label">Net balance</div>
          <div className="value">{s ? formatAED(s.netBalance) : '—'}</div>
        </div>
      </div>
      <div className="card" style={{ marginTop: '1rem' }}>
        <h2>Invoice totals (sum of all invoices)</h2>
        <p style={{ fontSize: '1.25rem', margin: 0 }}>{s ? formatAED(s.invoicesTotal) : '—'}</p>
        <p style={{ color: 'var(--muted)', marginTop: '0.5rem' }}>
          Use the Transactions page to record revenue and expenses. Person totals update from person-linked entries.
        </p>
      </div>
    </div>
  )
}
