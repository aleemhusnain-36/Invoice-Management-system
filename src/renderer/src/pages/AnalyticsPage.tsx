import { useEffect, useState } from 'react'
import { getToken } from '../lib/useSession'
import { formatAED } from '../lib/money'

export default function AnalyticsPage() {
  const token = getToken()!
  const [data, setData] = useState<{
    revenueTrend: { month: string; total: number }[]
    expenseTrend: { month: string; total: number }[]
    unusual: { id: number; kind: string; amount: number; description: string; reason: string }[]
    forecastNextMonth: number | null
  } | null>(null)

  useEffect(() => {
    void (async () => {
      const r = await window.api.analytics.run(token)
      if (r.ok && r.revenueTrend) {
        setData({
          revenueTrend: r.revenueTrend,
          expenseTrend: r.expenseTrend || [],
          unusual: (r.unusual || []) as { id: number; kind: string; amount: number; description: string; reason: string }[],
          forecastNextMonth: r.forecastNextMonth ?? null
        })
      }
    })()
  }, [token])

  return (
    <div>
      <h1 style={{ marginTop: 0 }}>AI insights</h1>
      <p style={{ color: 'var(--muted)', maxWidth: 720 }}>
        Offline analytics: monthly revenue/expense trends, simple next-month revenue estimate from recent momentum, and statistical flags for unusual
        transaction amounts (2.5σ from mean).
      </p>

      {data?.forecastNextMonth != null && (
        <div className="card">
          <h2>Forecast (next month revenue)</h2>
          <p style={{ fontSize: '1.25rem', margin: 0 }}>{formatAED(data.forecastNextMonth)}</p>
        </div>
      )}

      <div className="card">
        <h2>Revenue by month</h2>
        <table className="data">
          <thead>
            <tr>
              <th>Month</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {(data?.revenueTrend || []).map((r) => (
              <tr key={r.month}>
                <td>{r.month}</td>
                <td>{formatAED(r.total)}</td>
              </tr>
            ))}
            {(!data?.revenueTrend || data.revenueTrend.length === 0) && (
              <tr>
                <td colSpan={2} style={{ color: 'var(--muted)' }}>
                  No revenue data yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h2>Expenses by month</h2>
        <table className="data">
          <thead>
            <tr>
              <th>Month</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {(data?.expenseTrend || []).map((r) => (
              <tr key={r.month}>
                <td>{r.month}</td>
                <td>{formatAED(r.total)}</td>
              </tr>
            ))}
            {(!data?.expenseTrend || data.expenseTrend.length === 0) && (
              <tr>
                <td colSpan={2} style={{ color: 'var(--muted)' }}>
                  No expense data yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h2>Unusual transactions</h2>
        <table className="data">
          <thead>
            <tr>
              <th>ID</th>
              <th>Kind</th>
              <th>Amount</th>
              <th>Note</th>
            </tr>
          </thead>
          <tbody>
            {(data?.unusual || []).map((u) => (
              <tr key={u.id}>
                <td>{u.id}</td>
                <td>{u.kind}</td>
                <td>{formatAED(u.amount)}</td>
                <td>{u.reason}</td>
              </tr>
            ))}
            {(!data?.unusual || data.unusual.length === 0) && (
              <tr>
                <td colSpan={4} style={{ color: 'var(--muted)' }}>
                  No outliers detected.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
