import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { format } from "date-fns";
import InvoicePrintView from "../components/InvoicePrintView";
import { amountToWordsAED, formatAED } from "../lib/money";
import { getToken } from "../lib/useSession";
import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";
import * as XLSX from "xlsx";

function uid() {
  return Math.random().toString(36).slice(2);
}

function calcLine(hours, unit, vatPct) {
  const taxable = Math.round(hours * unit * 100) / 100;
  const vat_amount = Math.round(taxable * (vatPct / 100) * 100) / 100;
  const net_amount = Math.round((taxable + vat_amount) * 100) / 100;
  return { taxable, vat_amount, net_amount };
}

export default function InvoiceEditorPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const token = getToken();

  const [company, setCompany] = useState({
    company_name: "",
    company_arabic: "",
    address_line1: "",
    address_line2: "",
    address_line3: "",
    phone: "",
    trn: "",
    company_logo: "",
  });
  const [persons, setPersons] = useState([]);
  const [invoiceNumber, setInvoiceNumber] = useState("001");
  const [invoiceDate, setInvoiceDate] = useState(
    format(new Date(), "yyyy-MM-dd"),
  );
  const [invoiceMonth, setInvoiceMonth] = useState(format(new Date(), "MMMM"));
  const [clientId, setClientId] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientAddress, setClientAddress] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [clientTrn, setClientTrn] = useState("");
  const [themeId, setThemeId] = useState("betterway-pdf");
  const [lines, setLines] = useState([
    {
      id: uid(),
      description: "",
      hours: 0,
      unit_price: 0,
      vat_pct: 5,
      ...calcLine(0, 0, 5),
    },
  ]);
  const [deductionAmount, setDeductionAmount] = useState(0);
  const [deductionCount, setDeductionCount] = useState(0);
  const [deductionLabel, setDeductionLabel] = useState("Absent Deduction");
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState(null);
  const [saveSuccessNo, setSaveSuccessNo] = useState(null);
  const [invoiceDbId, setInvoiceDbId] = useState(null);

  useEffect(() => {
    if (!saveSuccessNo) return;
    const t = window.setTimeout(() => setSaveSuccessNo(null), 10000);
    return () => window.clearTimeout(t);
  }, [saveSuccessNo]);

  const load = useCallback(async () => {
    const c = await window.api.company.get(token);
    if (c.ok && c.company) {
      const co = c.company;
      setCompany({
        company_name: co.company_name || "",
        company_arabic: co.company_arabic || "",
        address_line1: co.address_line1 || "",
        address_line2: co.address_line2 || "",
        address_line3: co.address_line3 || "",
        phone: co.phone || "",
        trn: co.trn || "",
        company_logo: co.company_logo || "",
      });
    }
    const pl = await window.api.persons.list(token);
    if (pl.ok && pl.persons) setPersons(pl.persons);

    if (id && id !== "new") {
      const inv = await window.api.invoices.get(token, Number(id));
      if (inv.ok && inv.invoice) {
        const i = inv.invoice;
        const addr = String(i.company_address || "").split("\n");
        setCompany({
          company_name: String(i.company_name_snapshot || ""),
          company_arabic: String(i.company_arabic_snapshot || ""),
          address_line1: addr[0] || "",
          address_line2: addr[1] || "",
          address_line3: addr[2] || "",
          phone: String(i.company_phone || ""),
          trn: String(i.company_trn || ""),
          company_logo: String(i.company_logo_snapshot || ""),
        });
        setInvoiceDbId(Number(i.id));
        setInvoiceNumber(String(i.invoice_number));
        setInvoiceDate(String(i.invoice_date).slice(0, 10));
        setInvoiceMonth(String(i.invoice_month || ""));
        setClientId(i.client_id ? Number(i.client_id) : "");
        setClientName(String(i.client_name_snapshot || ""));
        setClientAddress(String(i.client_address || ""));
        setClientPhone(String(i.client_phone || ""));
        setClientTrn(String(i.client_trn || ""));
        setDeductionAmount(Number(i.deduction_amount || 0));
        setDeductionCount(Number(i.deduction_count || 0));
        setDeductionLabel(String(i.deduction_label || "Absent Deduction"));
        {
          const tid = String(i.theme_id || "betterway-pdf");
          setThemeId(tid === "betterway" ? "betterway-pdf" : tid);
        }
        const its = inv.items || [];
        setLines(
          its.map((r) => {
            const hours = Number(r.hours);
            const unit_price = Number(r.unit_price);
            const vat_pct = Number(r.vat_pct);
            const c = calcLine(hours, unit_price, vat_pct);
            return {
              id: uid(),
              description: String(r.description || ""),
              hours,
              unit_price,
              vat_pct,
              taxable: Number(r.taxable ?? c.taxable),
              vat_amount: Number(r.vat_amount ?? c.vat_amount),
              net_amount: Number(r.net_amount ?? c.net_amount),
            };
          }),
        );
      }
    } else {
      const n = await window.api.invoices.nextNumber(token);
      if (n.ok && n.next) setInvoiceNumber(n.next);
    }
  }, [token, id]);

  useEffect(() => {
    void load();
  }, [load]);

  const onClientSelect = (pid) => {
    if (!pid) {
      setClientId("");
      return;
    }
    const p = persons.find((x) => x.id === Number(pid));
    if (p) {
      setClientId(p.id);
      setClientName(p.name);
      setClientAddress(p.address);
      setClientPhone(p.phone);
      setClientTrn(p.trn);
    }
  };

  const updateLine = (lid, patch) => {
    setLines((prev) =>
      prev.map((row) => {
        if (row.id !== lid) return row;
        const next = { ...row, ...patch };
        const vat = next.vat_pct;
        const { taxable, vat_amount, net_amount } = calcLine(
          next.hours,
          next.unit_price,
          vat,
        );
        return { ...next, taxable, vat_amount, net_amount };
      }),
    );
  };

  const totals = useMemo(() => {
    const subtotal = lines.reduce((s, l) => s + l.taxable, 0);
    const vatTotal = lines.reduce((s, l) => s + l.vat_amount, 0);
    const rawGrand = lines.reduce((s, l) => s + l.net_amount, 0);
    const grand = rawGrand - deductionAmount;
    return {
      subtotal: Math.round(subtotal * 100) / 100,
      vatTotal: Math.round(vatTotal * 100) / 100,
      grand: Math.round(grand * 100) / 100,
    };
  }, [lines, deductionAmount]);

  const amountWords = useMemo(
    () => amountToWordsAED(totals.grand),
    [totals.grand],
  );

  const companyLines = [
    company.address_line1,
    company.address_line2,
    company.address_line3,
  ].filter(Boolean);
  const clientLines = clientAddress.split("\n").map((l) => l.trim());

  const printProps = {
    themeId,
    companyName: company.company_name,
    companyArabic: company.company_arabic,
    companyLogoUrl: company.company_logo || undefined,
    companyLines: companyLines.length ? companyLines : [""],
    companyPhone: company.phone,
    companyTrn: company.trn,
    clientName,
    clientLines: clientLines.length ? clientLines : [""],
    clientPhone: clientPhone,
    clientTrn: clientTrn.replace(/\D/g, ""),
    invoiceNumber,
    invoiceMonth,
    invoiceDateDisplay: format(
      new Date(invoiceDate + "T12:00:00"),
      "dd/MM/yyyy",
    ),
    lines: lines.map(
      ({
        description,
        hours,
        unit_price,
        vat_pct,
        taxable,
        vat_amount,
        net_amount,
      }) => ({
        description,
        hours,
        unit_price,
        vat_pct,
        taxable,
        vat_amount,
        net_amount,
      }),
    ),
    subtotal: totals.subtotal,
    vatTotal: totals.vatTotal,
    grandTotal: totals.grand,
    deductionAmount: deductionAmount,
    deductionCount: deductionCount,
    deductionLabel: deductionLabel,
    amountInWords: amountWords,
  };

  const save = async () => {
    setSaving(true);
    setSaveMsg(null);
    setSaveSuccessNo(null);
    const payload = {
      id: invoiceDbId ?? undefined,
      invoice_number: invoiceNumber,
      invoice_month: invoiceMonth,
      invoice_date: invoiceDate,
      client_id: clientId === "" ? null : clientId,
      theme_id: themeId === "betterway" ? "betterway-pdf" : themeId,
      company_name_snapshot: company.company_name,
      company_address: [
        company.address_line1,
        company.address_line2,
        company.address_line3,
      ]
        .filter(Boolean)
        .join("\n"),
      company_phone: company.phone,
      company_trn: company.trn,
      company_arabic_snapshot: company.company_arabic,
      company_logo_snapshot: company.company_logo,
      client_name_snapshot: clientName,
      client_address: clientAddress,
      client_phone: clientPhone,
      client_trn: clientTrn.replace(/\D/g, ""),
      subtotal: totals.subtotal,
      vat_total: totals.vatTotal,
      grand_total: totals.grand,
      deduction_amount: deductionAmount,
      deduction_count: deductionCount,
      deduction_label: deductionLabel,
      amount_in_words: amountWords,
      items: printProps.lines,
    };
    const r = await window.api.invoices.save(token, payload);
    setSaving(false);
    if (r.ok && r.id) {
      setInvoiceDbId(Number(r.id));
      setSaveMsg(null);
      setSaveSuccessNo(invoiceNumber);
      nav(`/invoices/${r.id}`, { replace: true });
    } else {
      setSaveMsg(
        r.error || "Save failed — check invoice number is unique or try again.",
      );
    }
  };

  const doPrint = () => {
    window.print();
  };

  const exportPdf = async () => {
    const el = document.getElementById("invoice-print-root");
    if (!el) return;
    const canvas = await html2canvas(el, {
      scale: 2,
      useCORS: true,
      backgroundColor: "#ffffff",
    });
    const img = canvas.toDataURL("image/png");
    const pdf = new jsPDF({ orientation: "p", unit: "mm", format: "a4" });
    const w = pdf.internal.pageSize.getWidth();
    const h = (canvas.height * w) / canvas.width;
    pdf.addImage(img, "PNG", 0, 0, w, h);
    pdf.save(`Invoice-${invoiceNumber}.pdf`);
  };

  const exportExcel = () => {
    const ws = XLSX.utils.aoa_to_sheet([
      ["TAX INVOICE"],
      [company.company_name],
      ...companyLines.map((l) => [l]),
      [`TRN: ${company.trn}`],
      [],
      [
        "Sr",
        "Description",
        "Hours",
        "Unit Price",
        "Taxable",
        "VAT %",
        "VAT",
        "Net AED",
      ],
      ...lines.map((l, i) => [
        i + 1,
        l.description,
        l.hours,
        l.unit_price,
        l.taxable,
        l.vat_pct,
        l.vat_amount,
        l.net_amount,
      ]),
      [],
      ["TOTAL", "", "", "", totals.subtotal, "", totals.vatTotal, totals.grand],
      [],
      ["Client", clientName],
      ["Client TRN", clientTrn],
      ["Invoice No", invoiceNumber],
      ["Date", printProps.invoiceDateDisplay],
      ["Month", invoiceMonth],
      ["In words", amountWords],
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Invoice");
    XLSX.writeFile(wb, `Invoice-${invoiceNumber}.xlsx`);
  };

  return (
    <div>
      <div
        className="no-print"
        style={{
          marginBottom: "1rem",
          display: "flex",
          flexWrap: "wrap",
          gap: "0.5rem",
          alignItems: "center",
        }}
      >
        <h1 style={{ margin: 0, flex: "1 1 100%" }}>
          {id && id !== "new" ? "Edit invoice" : "New invoice"}
        </h1>
        {saveSuccessNo ? (
          <p
            style={{
              margin: 0,
              flex: "1 1 100%",
              fontSize: "1rem",
              color: "var(--success)",
            }}
            role="status"
          >
            Your invoice No.{" "}
            <strong style={{ fontWeight: 800, color: "var(--success)" }}>
              {saveSuccessNo}
            </strong>{" "}
            saved successfully.
          </p>
        ) : null}
        <label>
          Theme
          <select
            value={themeId}
            onChange={(e) => setThemeId(e.target.value)}
            style={{ width: 160, marginLeft: 8 }}
          >
            <option value="betterway-pdf">BETTERWAY pad (PDF template)</option>
            <option value="classic">Classic (pad)</option>
            <option value="minimal">Minimal</option>
            <option value="navy">Corporate navy</option>
          </select>
        </label>
        {saveMsg ? (
          <span
            className="no-print"
            style={{
              color: "var(--danger)",
              flex: "1 1 100%",
              fontSize: "0.9rem",
            }}
          >
            {saveMsg}
          </span>
        ) : null}
        <button
          type="button"
          className="btn btn-primary"
          disabled={saving}
          onClick={() => void save()}
        >
          {saving ? "Saving…" : "Save"}
        </button>
        <button type="button" className="btn" onClick={doPrint}>
          Print
        </button>
        <button type="button" className="btn" onClick={() => void exportPdf()}>
          Export PDF
        </button>
        <button type="button" className="btn" onClick={exportExcel}>
          Export Excel
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => nav("/invoices")}
        >
          Back
        </button>
      </div>

      <div className="no-print card">
        <h2>Invoice details</h2>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
            gap: "0.75rem",
          }}
        >
          <div>
            <label>Invoice number</label>
            <input
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
            />
          </div>
          <div>
            <label>Date</label>
            <input
              type="date"
              value={invoiceDate}
              onChange={(e) => setInvoiceDate(e.target.value)}
            />
          </div>
          <div>
            <label>Month (label)</label>
            <input
              value={invoiceMonth}
              onChange={(e) => setInvoiceMonth(e.target.value)}
              placeholder="e.g. April"
            />
          </div>
          <div style={{ gridColumn: "1 / -1" }}>
            <label>Client (saved persons)</label>
            <select
              value={clientId === "" ? "" : String(clientId)}
              onChange={(e) => onClientSelect(e.target.value)}
              style={{ maxWidth: 400 }}
            >
              <option value="">— Select or type below —</option>
              {persons.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label>Client name</label>
            <input
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
            />
          </div>
          <div>
            <label>Client phone (optional)</label>
            <input
              value={clientPhone}
              onChange={(e) => setClientPhone(e.target.value)}
            />
          </div>
          <div>
            <label>Client TRN (optional)</label>
            <input
              value={clientTrn}
              onChange={(e) =>
                setClientTrn(e.target.value.replace(/[^\d]/g, ""))
              }
              maxLength={15}
            />
          </div>
          <div style={{ gridColumn: "1 / -1" }}>
            <label>Client address</label>
            <textarea
              value={clientAddress}
              onChange={(e) => setClientAddress(e.target.value)}
              rows={3}
            />
          </div>
        </div>
      </div>

      <div className="no-print card">
        <h2>Line items</h2>
        <table className="data">
          <thead>
            <tr>
              <th>#</th>
              <th>Description</th>
              <th>Hours / Qty</th>
              <th>Unit (AED)</th>
              <th>VAT %</th>
              <th>Taxable</th>
              <th>VAT</th>
              <th>Net</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {lines.map((l, idx) => (
              <tr key={l.id}>
                <td>{idx + 1}</td>
                <td>
                  <input
                    value={l.description}
                    onChange={(e) =>
                      updateLine(l.id, { description: e.target.value })
                    }
                  />
                </td>
                <td>
                  <input
                    type="number"
                    step="0.01"
                    value={l.hours}
                    onChange={(e) =>
                      updateLine(l.id, { hours: Number(e.target.value) })
                    }
                  />
                </td>
                <td>
                  <input
                    type="number"
                    step="0.01"
                    value={l.unit_price}
                    onChange={(e) =>
                      updateLine(l.id, { unit_price: Number(e.target.value) })
                    }
                  />
                </td>
                <td>
                  <input
                    type="number"
                    step="0.1"
                    value={l.vat_pct}
                    onChange={(e) =>
                      updateLine(l.id, { vat_pct: Number(e.target.value) })
                    }
                  />
                </td>
                <td>{formatAED(l.taxable)}</td>
                <td>{formatAED(l.vat_amount)}</td>
                <td>{formatAED(l.net_amount)}</td>
                <td>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() =>
                      setLines((p) => p.filter((x) => x.id !== l.id))
                    }
                  >
                    ✕
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <button
          type="button"
          className="btn"
          style={{ marginTop: "0.5rem" }}
          onClick={() =>
            setLines((p) => [
              ...p,
              {
                id: uid(),
                description: "",
                hours: 0,
                unit_price: 0,
                vat_pct: 5,
                ...calcLine(0, 0, 5),
              },
            ])
          }
        >
          Add row
        </button>
        <div
          style={{
            marginTop: "1rem",
            display: "flex",
            gap: "2rem",
            flexWrap: "wrap",
          }}
        >
          <strong>Subtotal: {formatAED(totals.subtotal)}</strong>
          <strong>VAT total: {formatAED(totals.vatTotal)}</strong>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <input
              value={deductionLabel}
              onChange={(e) => setDeductionLabel(e.target.value)}
              placeholder="Deduction Label"
              style={{ width: 140, padding: "2px 5px", fontSize: "0.85rem" }}
            />

            <input
              type="number"
              value={deductionCount}
              onChange={(e) => setDeductionCount(Number(e.target.value))}
              placeholder="Count (Hours/Days)"
              style={{ width: 80, padding: "2px 5px", fontSize: "0.85rem" }}
            />

            <input
              type="number"
              value={deductionAmount}
              onChange={(e) => setDeductionAmount(Number(e.target.value))}
              placeholder="Amount"
              style={{ width: 100, padding: "2px 5px", fontSize: "0.85rem" }}
            />
          </div>
          <strong>Grand total: {formatAED(totals.grand)}</strong>
        </div>
        <p style={{ color: "var(--muted)", marginTop: "0.5rem" }}>
          Amount in words: {amountWords}
        </p>
      </div>

      <div
        style={{ background: "#fff", padding: "1rem", borderRadius: 8 }}
        className="invoice-print-wrap"
      >
        <InvoicePrintView {...printProps} />
      </div>

      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          .invoice-print-wrap, .invoice-print-wrap * { visibility: visible !important; }
          .invoice-print-wrap { position: absolute; left: 0; top: 0; width: 100%; padding: 0 !important; background: #fff !important; }
        }
      `}</style>
    </div>
  );
}
