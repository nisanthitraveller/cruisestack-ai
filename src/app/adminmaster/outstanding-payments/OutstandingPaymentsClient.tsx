"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type OutstandingRow = {
  companyId: number;
  companyName: string;
  customerEmail: string | null;
  planName: string | null;
  invoice: {
    id: string;
    invoiceNumber: string;
    invoiceDate: string | null;
    billingPeriodStart: string | null;
    billingPeriodEnd: string | null;
    amountRemaining: number;
    currency: string;
    paymentStatus: string;
    failureReason: string | null;
    hostedInvoiceUrl: string | null;
    invoicePdf: string | null;
    canCopyPaymentLink: boolean;
    canOpenPaymentPage: boolean;
    canDownloadPdf: boolean;
  };
};

function formatDate(value: string | null) {
  if (!value) return "Not available";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Not available"
    : new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

function formatMoney(value: number, currency: string) {
  return new Intl.NumberFormat("en", { style: "currency", currency: currency || "USD" }).format(value || 0);
}

async function copyText(value: string) {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(value);
  const input = document.createElement("textarea");
  input.value = value;
  input.style.position = "fixed";
  input.style.opacity = "0";
  document.body.appendChild(input);
  input.select();
  if (!document.execCommand("copy")) throw new Error("Clipboard access was blocked");
  input.remove();
}

export default function OutstandingPaymentsClient() {
  const [rows, setRows] = useState<OutstandingRow[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");

  async function loadRows() {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (status) params.set("status", status);
      const response = await fetch(`/api/adminmaster/outstanding-payments?${params.toString()}`, { cache: "no-store" });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.message || "Unable to load outstanding payments");
      setRows(result.rows || []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load outstanding payments");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadRows();
    }, 0);
    return () => window.clearTimeout(timer);
    // The initial list loads once; filters use Apply.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function invoiceAction(row: OutstandingRow, action: string) {
    setBusy(`${action}-${row.invoice.id}`);
    setNotice("");
    try {
      const response = await fetch("/api/adminmaster/company-billing", {
        body: JSON.stringify({ companyId: row.companyId, invoiceId: row.invoice.id, action }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.message || "Unable to process invoice action");
      if (action === "copy_payment_link") {
        await copyText(result.paymentLink);
        setNotice("Payment link copied to the clipboard.");
      } else if (action === "open_payment_page") {
        window.open(result.paymentLink, "_blank", "noopener,noreferrer");
      } else if (action === "download_invoice_pdf") {
        window.open(result.invoicePdf, "_blank", "noopener,noreferrer");
      } else {
        setNotice("Payment status refreshed from Stripe.");
        await loadRows();
      }
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Unable to process invoice action");
    } finally {
      setBusy("");
    }
  }

  return (
    <section className="adminmaster-panel">
      <div className="adminmaster-panel-header">
        <div><h2>Outstanding payments</h2><span>Live unpaid Stripe invoices</span></div>
        <Link className="adminmaster-refresh" href="/adminmaster/companies">Company management</Link>
      </div>
      {error ? <div className="adminmaster-login-error">{error}</div> : null}
      {notice ? <div className="adminmaster-success">{notice}</div> : null}
      <div className="billing-filters">
        <input aria-label="Search outstanding payments" onChange={(event) => setQuery(event.target.value)} placeholder="Company, customer or invoice" value={query} />
        <select aria-label="Filter outstanding payment status" onChange={(event) => setStatus(event.target.value)} value={status}>
          <option value="">All outstanding statuses</option>
          <option value="open">Open</option>
          <option value="failed">Failed</option>
          <option value="processing">Processing</option>
          <option value="draft">Draft</option>
        </select>
        <button className="adminmaster-button update" onClick={loadRows} type="button">Apply</button>
        <button className="adminmaster-refresh" onClick={loadRows} type="button">Refresh</button>
      </div>
      {loading ? <div className="adminmaster-empty">Loading outstanding payments…</div> : rows.length ? (
        <div className="adminmaster-table-wrap">
          <table className="adminmaster-table billing-invoice-table">
            <thead><tr><th>Company</th><th>Customer email</th><th>Plan</th><th>Invoice</th><th>Billing period</th><th>Invoice date</th><th>Outstanding</th><th>Status</th><th>Failure reason</th><th>Actions</th></tr></thead>
            <tbody>{rows.map((row) => {
              const invoice = row.invoice;
              const isBusy = Boolean(busy);
              return <tr key={`${row.companyId}-${invoice.id}`}>
                <td><strong>{row.companyName}</strong></td>
                <td>{row.customerEmail || "-"}</td>
                <td>{row.planName || "-"}</td>
                <td>{invoice.invoiceNumber}</td>
                <td>{formatDate(invoice.billingPeriodStart)} – {formatDate(invoice.billingPeriodEnd)}</td>
                <td>{formatDate(invoice.invoiceDate)}</td>
                <td>{formatMoney(invoice.amountRemaining, invoice.currency)}</td>
                <td><span className={`adminmaster-pill billing-status ${invoice.paymentStatus.toLowerCase()}`}>{invoice.paymentStatus}</span></td>
                <td>{invoice.failureReason || "-"}</td>
                <td><div className="billing-invoice-actions">
                  <button disabled={!invoice.canCopyPaymentLink || isBusy} onClick={() => invoiceAction(row, "copy_payment_link")} type="button">Copy payment link</button>
                  <button disabled={!invoice.canOpenPaymentPage || isBusy} onClick={() => invoiceAction(row, "open_payment_page")} type="button">Open page</button>
                  <button disabled={!invoice.canDownloadPdf || isBusy} onClick={() => invoiceAction(row, "download_invoice_pdf")} type="button">Invoice PDF</button>
                  <button disabled={isBusy} onClick={() => invoiceAction(row, "refresh")} type="button">Refresh status</button>
                </div></td>
              </tr>;
            })}</tbody>
          </table>
        </div>
      ) : <div className="adminmaster-empty">No outstanding payments found.</div>}
    </section>
  );
}
