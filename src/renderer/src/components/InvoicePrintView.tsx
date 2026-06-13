import { useEffect, useState } from 'react'
import { formatAED } from '../lib/money'
import { renderPdfFirstPageToDataUrl } from '../lib/renderPdfPage'
import './invoice-print.css'

function formatNumber(n: number): string {
  return n.toLocaleString('en-AE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })
}

export type InvoiceLine = {
  description: string
  hours: number
  unit_price: number
  vat_pct: number
  taxable: number
  vat_amount: number
  net_amount: number
}

export type InvoicePrintProps = {
  themeId: string
  companyName: string
  /** Arabic / secondary header line (BETTERWAY-style pad) */
  companyArabic: string
  /** PNG data URL from scanned invoice header (optional) */
  companyLogoUrl?: string
  companyLines: string[]
  companyPhone: string
  companyTrn: string
  clientName: string
  clientLines: string[]
  clientPhone: string
  clientTrn: string
  invoiceNumber: string
  invoiceMonth: string
  invoiceDateDisplay: string
  lines: InvoiceLine[]
  subtotal: number
  vatTotal: number
  grandTotal: number
  deductionAmount?: number
  deductionCount?: number
  deductionLabel?: string
  amountInWords: string
  /** Override default BETTERWAY PDF path (Vite public URL, e.g. /assets/BETTERWAY-1.pdf) */
  pdfTemplateUrl?: string
}

function themeClass(themeId: string): string {
  if (themeId === 'betterway-pdf' || themeId === 'betterway') return 'theme-betterway-pdf'
  if (themeId === 'minimal') return 'theme-minimal'
  if (themeId === 'navy') return 'theme-navy'
  return 'theme-classic'
}

export default function InvoicePrintView(p: InvoicePrintProps) {
  const tc = themeClass(p.themeId)
  const isPdfTemplate = p.themeId === 'betterway-pdf' || p.themeId === 'betterway'
  const clientAddr = p.clientLines.filter(Boolean)
  const [pdfBg, setPdfBg] = useState<string | null>(null)
  const [pdfLoadErr, setPdfLoadErr] = useState<string | null>(null)

  useEffect(() => {
    if (!isPdfTemplate) {
      setPdfBg(null)
      setPdfLoadErr(null)
      return
    }
    let cancelled = false
    const base = import.meta.env.BASE_URL.endsWith('/') ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`
    const url = p.pdfTemplateUrl ?? `${base}assets/BETTERWAY-1.pdf`
    setPdfBg(null)
    setPdfLoadErr(null)
    void (async () => {
      try {
        const dataUrl = await renderPdfFirstPageToDataUrl(url, 2)
        if (!cancelled) setPdfBg(dataUrl)
      } catch (e) {
        if (!cancelled) setPdfLoadErr(e instanceof Error ? e.message : String(e))
      }
    })()
    return () => {
      cancelled = true
    }
  }, [isPdfTemplate, p.pdfTemplateUrl])

  const showClassicHeader = !isPdfTemplate

  const body = (
    <>
      {isPdfTemplate ? <div className="inv-pdf-tax-title">TAX INVOICE</div> : null}
      <div className="inv-top-corners">
        <div className="inv-corner-left">
          <span className="inv-label">Invoice No:</span> {p.invoiceNumber}
        </div>
        <div className="inv-corner-right">
          <span className="inv-label">DATE:</span> {p.invoiceDateDisplay}
        </div>
      </div>

      {/* Client details — above items table */}
      <div className="inv-client-above-table">
        <div className="inv-section-label">Client / Recipient details : </div>
        <div className="inv-client-name">{p.clientName || '\u00A0'}</div>
        {clientAddr.map((line, i) => (
          <div key={i} className="inv-client-addr">
            {line}
          </div>
        ))}
        {p.clientPhone ? <div className="inv-client-addr">Tel: {p.clientPhone}</div> : null}
        <div className="inv-client-trn">
          <span className="inv-label">TRN:</span> {p.clientTrn ? `# ${p.clientTrn}` : ''}
        </div>
      </div>

      <div className="inv-month-line">Invoice for The Month of {p.invoiceMonth || '—'}.</div>

      <table className="inv-table">
        <thead>
          <tr>
            <th className="c-sr">Sr.No</th>
            <th className="c-desc">Trade / Description</th>
            <th className="c-hours">No. of Hours</th>
            <th className="c-price">Unit Price</th>
            <th className="c-taxable">Taxable Amount (AED)</th>
            <th className="c-vatp">VAT %</th>
            <th className="c-vat">VAT Amount</th>
            <th className="c-net">Net Amount (AED)</th>
          </tr>
        </thead>
        <tbody>
          {p.lines.map((row, idx) => (
            <tr key={idx}>
              <td className="c-sr">{idx + 1}</td>
              <td className="c-desc">{row.description}</td>
              <td className="c-hours num">{row.hours}</td>
              <td className="c-price num">{formatNumber(row.unit_price)}</td>
              <td className="c-taxable num">{formatNumber(row.taxable)}</td>
              <td className="c-vatp num">{row.vat_pct.toFixed(2)}%</td>
              <td className="c-vat num">{formatNumber(row.vat_amount)}</td>
              <td className="c-net num">{formatNumber(row.net_amount)}</td>
            </tr>
          ))}
          <tr className="inv-total-row">
            <td colSpan={4} className="total-label">
              TOTAL
            </td>
            <td className="c-taxable num">{formatNumber(p.subtotal)}</td>
            <td className="c-vatp" />
            <td className="c-vat num">{formatNumber(p.vatTotal)}</td>
            <td className="c-net num">{formatNumber(p.subtotal + p.vatTotal)}</td>
          </tr>
          {p.deductionAmount ? (
            <tr className="inv-deduction-row">
              <td className="c-sr" />
              <td className="total-label">
                {p.deductionLabel || 'Absent Deduction'}
              </td>
              <td className="c-hours num">{p.deductionCount || ''}</td>
              <td className="c-unit num" />
              <td className="c-taxable num" />
              <td className="c-vatp" />
              <td className="c-vat num" />
              <td className="c-net num">({formatNumber(p.deductionAmount)})</td>
            </tr>
          ) : null}
          <tr className="inv-grand-total-row-in-table">
            <td colSpan={7} className="total-label">
              Grand Total
            </td>
            <td className="c-net num">{formatNumber(p.grandTotal)}</td>
          </tr>
        </tbody>
      </table>

      <div className="inv-words-below-table">
        <span className="inv-label">Total Amount in Words:</span> {p.amountInWords}
      </div>

      <div className="inv-footer-block">
        {p.companyTrn ? (
          <div className="inv-company-fixed-trn">
            <span className="inv-label">TRN:</span> {p.companyTrn}
          </div>
        ) : null}
        <div className="inv-company-fixed-sign">{p.companyName || '\u00A0'}</div>
        <div className="inv-signature-row">Recipient Signature…………………………….</div>
      </div>
    </>
  )

  return (
    <div className={`invoice-sheet ${tc} ${isPdfTemplate ? 'inv-pdf-sheet' : ''}`} id="invoice-print-root">
      {isPdfTemplate && pdfBg ? (
        <div className="inv-pdf-bg-layer" style={{ backgroundImage: `url(${pdfBg})` }} aria-hidden />
      ) : null}
      {isPdfTemplate && !pdfBg && !pdfLoadErr ? (
        <div className="inv-pdf-loading no-print">Loading PDF template…</div>
      ) : null}
      {isPdfTemplate && pdfLoadErr ? (
        <div className="inv-pdf-error no-print" role="alert">
          PDF template failed: {pdfLoadErr}
        </div>
      ) : null}

      {showClassicHeader && (
        <>
          <div className="inv-title">TAX INVOICE</div>
          <div className="inv-company-block">
            <div className="inv-logo-wrap">
              <img src={p.companyLogoUrl || import.meta.env.BASE_URL + 'assets/logo.png'} alt="" className="inv-company-logo-img" />
            </div>
            {p.companyArabic.trim() ? <div className="inv-arabic inv-arabic-center">{p.companyArabic}</div> : null}
            <div className="inv-line inv-trn">
              <span className="inv-label">TRN:</span> {p.companyTrn || '—'}
            </div>
            <div className="inv-company-name">{p.companyName || '\u00A0'}</div>
            {p.companyLines.map((line, i) => (
              <div key={i} className="inv-line">
                {line}
              </div>
            ))}
            {p.companyPhone ? <div className="inv-line">Tel: {p.companyPhone}</div> : null}
          </div>
        </>
      )}

      {isPdfTemplate ? <div className="inv-pdf-content">{body}</div> : body}
    </div>
  )
}
