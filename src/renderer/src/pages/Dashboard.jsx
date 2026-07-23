import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useSession } from "../lib/useSession";
import { formatAED } from "../lib/money";
import AppLogo from "../components/AppLogo";

export default function Dashboard() {
  const { token } = useSession();
  const [fin, setFin] = useState(null);
  const [recent, setRecent] = useState([]);

  useEffect(() => {
    if (!token) return;
    void (async () => {
      const s = await window.api.finance.summary(token);
      if (s.ok && s.totalRevenue != null) {
        setFin({
          totalRevenue: s.totalRevenue,
          totalExpenses: s.totalExpenses ?? 0,
          netBalance: s.netBalance ?? 0,
          invoicesTotal: s.invoicesTotal ?? 0,
        });
      }
      const t = await window.api.transactions.list(token);
      if (t.ok && t.transactions) setRecent(t.transactions.slice(0, 8));
    })();
  }, [token]);

  return (
    <div>
      <div className="dashboard-hero">
        <AppLogo size={52} />
        <div>
          <h1>Umer&apos;s Invoice Manager</h1>
          <p>Dashboard — overview &amp; quick actions</p>
        </div>
      </div>
      <div className="grid-3">
        <div className="stat">
          <div className="label">Total revenue (recorded)</div>
          <div className="value">{fin ? formatAED(fin.totalRevenue) : "—"}</div>
        </div>
        <div className="stat">
          <div className="label">Total expenses</div>
          <div className="value">
            {fin ? formatAED(fin.totalExpenses) : "—"}
          </div>
        </div>
        <div className="stat">
          <div className="label">Net balance</div>
          <div className="value">{fin ? formatAED(fin.netBalance) : "—"}</div>
        </div>
      </div>
      <div className="grid-3" style={{ marginTop: "1rem" }}>
        <div className="stat">
          <div className="label">Total invoiced (sum)</div>
          <div className="value">
            {fin ? formatAED(fin.invoicesTotal) : "—"}
          </div>
        </div>
        <div className="stat">
          <div className="label">Quick actions</div>
          <div
            style={{
              marginTop: "0.5rem",
              display: "flex",
              gap: "0.5rem",
              flexWrap: "wrap",
            }}
          >
            <Link to="/invoices/new" className="btn btn-primary">
              New invoice
            </Link>
            <Link to="/transactions" className="btn">
              Add transaction
            </Link>
          </div>
        </div>
        <div className="stat">
          <div className="label">Status</div>
          <div className="value" style={{ fontSize: "1rem" }}>
            Fully offline · SQLite
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: "1rem" }}>
        <h2>Recent transactions</h2>
        <table className="data">
          <thead>
            <tr>
              <th>Date</th>
              <th>Kind</th>
              <th>Amount</th>
              <th>Description</th>
            </tr>
          </thead>
          <tbody>
            {recent.map((row) => {
              const r = row;
              return (
                <tr key={String(r.id)}>
                  <td>{String(r.date_iso)}</td>
                  <td>{String(r.transaction_kind)}</td>
                  <td>{formatAED(Number(r.amount))}</td>
                  <td>{String(r.description || "")}</td>
                </tr>
              );
            })}
            {recent.length === 0 && (
              <tr>
                <td colSpan={4} style={{ color: "var(--muted)" }}>
                  No transactions yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
