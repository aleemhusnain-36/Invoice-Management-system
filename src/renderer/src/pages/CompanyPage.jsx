import { useEffect, useState } from "react";
import { getToken } from "../lib/useSession";

export default function CompanyPage() {
  const token = getToken();
  const [form, setForm] = useState({
    company_name: "",
    company_arabic: "",
    address_line1: "",
    address_line2: "",
    address_line3: "",
    phone: "",
    trn: "",
    company_logo: "",
  });
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    void (async () => {
      const r = await window.api.company.get(token);
      if (r.ok && r.company) {
        const c = r.company;
        setForm({
          company_name: c.company_name || "",
          company_arabic: c.company_arabic || "",
          address_line1: c.address_line1 || "",
          address_line2: c.address_line2 || "",
          address_line3: c.address_line3 || "",
          phone: c.phone || "",
          trn: c.trn || "",
          company_logo: c.company_logo || "",
        });
      }
    })();
  }, [token]);

  const submit = async (e) => {
    e.preventDefault();
    setMsg(null);
    const r = await window.api.company.save(token, form);
    setMsg(r.ok ? "Saved." : r.error || "Failed");
  };

  return (
    <div>
      <h1 style={{ marginTop: 0 }}>Company profile</h1>
      <p style={{ color: "var(--muted)", maxWidth: 640 }}>
        These details appear at the top of every tax invoice. Nothing is
        hardcoded — update anytime.
      </p>
      <form
        className="card"
        onSubmit={(e) => void submit(e)}
        style={{ maxWidth: 560 }}
      >
        <div className="form-grid">
          <div>
            <label>Company name</label>
            <input
              value={form.company_name}
              onChange={(e) =>
                setForm((f) => ({ ...f, company_name: e.target.value }))
              }
              required
            />
          </div>
          <div style={{ gridColumn: "1 / -1" }}>
            <label>
              Company name (Arabic — optional, BETTERWAY pad header)
            </label>
            <textarea
              value={form.company_arabic}
              onChange={(e) =>
                setForm((f) => ({ ...f, company_arabic: e.target.value }))
              }
              rows={2}
              dir="rtl"
              placeholder="Arabic header line above English name"
            />
          </div>
          <div>
            <label>Address line 1</label>
            <input
              value={form.address_line1}
              onChange={(e) =>
                setForm((f) => ({ ...f, address_line1: e.target.value }))
              }
            />
          </div>
          <div>
            <label>Address line 2</label>
            <input
              value={form.address_line2}
              onChange={(e) =>
                setForm((f) => ({ ...f, address_line2: e.target.value }))
              }
            />
          </div>
          <div>
            <label>Address line 3</label>
            <input
              value={form.address_line3}
              onChange={(e) =>
                setForm((f) => ({ ...f, address_line3: e.target.value }))
              }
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
            <label>TRN (Tax Registration Number)</label>
            <input
              value={form.trn}
              onChange={(e) => setForm((f) => ({ ...f, trn: e.target.value }))}
            />
          </div>
          {msg && (
            <div
              style={{
                color: msg.includes("Failed")
                  ? "var(--danger)"
                  : "var(--success)",
              }}
            >
              {msg}
            </div>
          )}
          <button type="submit" className="btn btn-primary">
            Save
          </button>
        </div>
      </form>
    </div>
  );
}
