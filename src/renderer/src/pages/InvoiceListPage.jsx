import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getToken } from "../lib/useSession";
import { formatAED } from "../lib/money";

export default function InvoiceListPage() {
  const token = getToken();
  const [rows, setRows] = useState([]);

  useEffect(() => {
    void (async () => {
      const r = await window.api.invoices.list(token);
      if (r.ok && r.invoices) setRows(r.invoices);
    })();
  }, [token]);

  const del = async (id) => {
    if (!confirm("Delete this invoice?")) return;
    await window.api.invoices.delete(token, id);
    setRows((r) => r.filter((x) => x.id !== id));
  };

  return (
    <div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "1rem",
          marginBottom: "1rem",
        }}
      >
        <h1 style={{ margin: 0 }}>Invoices</h1>
        <Link to="/invoices/new" className="btn btn-primary">
          New invoice
        </Link>
      </div>
      <div className="card">
        <table className="data">
          <thead>
            <tr>
              <th>No.</th>
              <th>Date</th>
              <th>Client</th>
              <th>Total</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id}>
                <td>{p.invoice_number}</td>
                <td>{p.invoice_date}</td>
                <td>{p.client_name_snapshot}</td>
                <td>{formatAED(p.grand_total)}</td>
                <td className="row-actions">
                  <Link to={`/invoices/${p.id}`} className="btn btn-ghost">
                    Open
                  </Link>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => void del(p.id)}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
