import { useEffect, useState } from "react";
import { getToken } from "../lib/useSession";
import { formatAED } from "../lib/money";

export default function TransactionsPage() {
  const token = getToken();
  const [persons, setPersons] = useState([]);
  const [rows, setRows] = useState([]);
  const [kind, setKind] = useState("revenue");
  const [personId, setPersonId] = useState("");
  const [amount, setAmount] = useState("");
  const [desc, setDesc] = useState("");

  const load = async () => {
    const p = await window.api.persons.list(token);
    if (p.ok && p.persons) setPersons(p.persons);
    const t = await window.api.transactions.list(token);
    if (t.ok && t.transactions) setRows(t.transactions);
  };

  useEffect(() => {
    void load();
  }, [token]);

  const submit = async (e) => {
    e.preventDefault();
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) return;
    let transaction_kind = kind;
    let pid = null;
    if (kind === "person_given" || kind === "person_received") {
      pid = personId ? Number(personId) : null;
      if (!pid) {
        alert("Select a person");
        return;
      }
    }
    await window.api.transactions.add(token, {
      person_id: pid,
      transaction_kind,
      amount: amt,
      description: desc,
    });
    setAmount("");
    setDesc("");
    void load();
  };

  return (
    <div>
      <h1 style={{ marginTop: 0 }}>Transactions</h1>
      <form
        className="card"
        onSubmit={(e) => void submit(e)}
        style={{ maxWidth: 720 }}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
            gap: "0.75rem",
          }}
        >
          <div>
            <label>Type</label>
            <select value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="revenue">Revenue (business)</option>
              <option value="expense">Expense (business)</option>
              <option value="person_received">Received from person</option>
              <option value="person_given">Given to person</option>
            </select>
          </div>
          {(kind === "person_given" || kind === "person_received") && (
            <div>
              <label>Person</label>
              <select
                value={personId}
                onChange={(e) => setPersonId(e.target.value)}
              >
                <option value="">— Select —</option>
                {persons.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label>Amount (AED)</label>
            <input
              type="number"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </div>
          <div style={{ gridColumn: "1 / -1" }}>
            <label>Description</label>
            <input value={desc} onChange={(e) => setDesc(e.target.value)} />
          </div>
        </div>
        <button
          type="submit"
          className="btn btn-primary"
          style={{ marginTop: "0.75rem" }}
        >
          Add transaction
        </button>
      </form>

      <div className="card" style={{ marginTop: "1rem" }}>
        <h2>History</h2>
        <table className="data">
          <thead>
            <tr>
              <th>Date</th>
              <th>Kind</th>
              <th>Person</th>
              <th>Amount</th>
              <th>Description</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const t = r;
              return (
                <tr key={String(t.id)}>
                  <td>
                    {String(t.date_iso)} {String(t.time_str)}
                  </td>
                  <td>{String(t.transaction_kind)}</td>
                  <td>{String(t.person_name || "—")}</td>
                  <td>{formatAED(Number(t.amount))}</td>
                  <td>{String(t.description || "")}</td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() =>
                        void window.api.transactions
                          .delete(token, Number(t.id))
                          .then(load)
                      }
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
