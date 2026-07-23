import { useEffect, useState } from "react";
import { getToken } from "../lib/useSession";
import { formatAED } from "../lib/money";

export default function PersonsPage() {
  const token = getToken();
  const [rows, setRows] = useState([]);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    address: "",
    trn: "",
  });

  const load = async () => {
    const r = await window.api.persons.list(token);
    if (r.ok && r.persons) setRows(r.persons);
  };

  useEffect(() => {
    void load();
  }, [token]);

  const submit = async (e) => {
    e.preventDefault();
    const r = await window.api.persons.save(token, {
      ...form,
      id: editing?.id,
    });
    if (r.ok) {
      setForm({ name: "", phone: "", address: "", trn: "" });
      setEditing(null);
      void load();
    } else alert(r.error || "Error");
  };

  const startEdit = (p) => {
    setEditing(p);
    setForm({ name: p.name, phone: p.phone, address: p.address, trn: p.trn });
  };

  const del = async (id) => {
    if (!confirm("Delete this person?")) return;
    await window.api.persons.delete(token, id);
    void load();
  };

  return (
    <div>
      <h1 style={{ marginTop: 0 }}>Persons</h1>
      <div className="grid-3" style={{ marginBottom: "1rem" }}>
        <form
          className="card"
          onSubmit={(e) => void submit(e)}
          style={{ gridColumn: "1 / -1" }}
        >
          <h2>{editing ? "Edit person" : "Add person"}</h2>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
              gap: "0.75rem",
            }}
          >
            <div>
              <label>Name</label>
              <input
                value={form.name}
                onChange={(e) =>
                  setForm((f) => ({ ...f, name: e.target.value }))
                }
                required
              />
            </div>
            <div>
              <label>Phone</label>
              <input
                value={form.phone}
                onChange={(e) =>
                  setForm((f) => ({ ...f, phone: e.target.value }))
                }
              />
            </div>
            <div>
              <label>TRN (10–15 digits)</label>
              <input
                value={form.trn}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    trn: e.target.value.replace(/\D/g, ""),
                  }))
                }
                maxLength={15}
              />
            </div>
            <div style={{ gridColumn: "1 / -1" }}>
              <label>Address</label>
              <textarea
                value={form.address}
                onChange={(e) =>
                  setForm((f) => ({ ...f, address: e.target.value }))
                }
                rows={2}
              />
            </div>
          </div>
          <div style={{ marginTop: "0.75rem", display: "flex", gap: "0.5rem" }}>
            <button type="submit" className="btn btn-primary">
              {editing ? "Update" : "Add"}
            </button>
            {editing && (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setEditing(null);
                  setForm({ name: "", phone: "", address: "", trn: "" });
                }}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="card">
        <table className="data">
          <thead>
            <tr>
              <th>Name</th>
              <th>Phone</th>
              <th>TRN</th>
              <th>Total given</th>
              <th>Total received</th>
              <th>Balance</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id}>
                <td>{p.name}</td>
                <td>{p.phone}</td>
                <td>{p.trn}</td>
                <td>{formatAED(p.total_given)}</td>
                <td>{formatAED(p.total_received)}</td>
                <td>{formatAED(p.balance)}</td>
                <td className="row-actions">
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => startEdit(p)}
                  >
                    Edit
                  </button>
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
