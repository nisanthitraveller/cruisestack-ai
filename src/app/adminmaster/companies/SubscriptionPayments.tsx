"use client";

import { useEffect, useMemo, useState } from "react";

type BillingCompany = {
  id: number;
  company_name: string;
  support_email: string | null;
};

type Invoice = {
  id: string;
  invoiceNumber: string;
  billingPeriodStart: string | null;
  billingPeriodEnd: string | null;
  invoiceDate: string | null;
  total: number;
  amountPaid: number;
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

type BillingData = {
  company: { id: number; name: string | null; email: string | null };
  subscription: {
    planName: string | null;
    status: string;
    amount: number;
    currency: string;
    billingCycle: string | null;
    currentPeriodStart: string | null;
    currentPeriodEnd: string | null;
    nextBillingDate: string | null;
    cancelAtPeriodEnd: boolean;
  };
  invoices: Invoice[];
  summary: { outstandingAmount: number; currency: string; invoiceCount: number };
};

function formatDate(value: string | null) {
  if (!value) return "Not available";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not available";
  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatMoney(value: number, currency: string) {
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency: currency || "USD",
    maximumFractionDigits: 2,
  }).format(Number(value || 0));
}

function statusClass(status: string) {
  return status.toLowerCase().replace(/\s+/g, "-");
}

async function postBillingAction(companyId: number, invoiceId: string, action: string) {
  const response = await fetch("/api/adminmaster/company-billing", {
    body: JSON.stringify({ companyId, invoiceId, action }),
    headers: { "Content-Type": "application/json" },
    method: "POST",
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.message || "Unable to process invoice action");
  return result;
}

async function copyText(value: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return;
  }

  const input = document.createElement("textarea");
  input.value = value;
  input.style.position = "fixed";
  input.style.opacity = "0";
  document.body.appendChild(input);
  input.focus();
  input.select();
  if (!document.execCommand("copy")) throw new Error("Clipboard access was blocked");
  input.remove();
}

export default function SubscriptionPayments({
  company,
  onClose,
}: {
  company: BillingCompany;
  onClose: () => void;
}) {
  const [billing, setBilling] = useState<BillingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [invoiceQuery, setInvoiceQuery] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [billingPeriod, setBillingPeriod] = useState("");
  const [outstandingOnly, setOutstandingOnly] = useState(false);
  const [notice, setNotice] = useState("");

  async function loadBilling() {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ companyId: String(company.id) });
      if (invoiceQuery.trim()) params.set("invoiceNumber", invoiceQuery.trim());
      if (paymentStatus) params.set("paymentStatus", paymentStatus);
      if (billingPeriod.trim()) params.set("billingPeriod", billingPeriod.trim());
      if (outstandingOnly) params.set("outstanding", "1");

      const response = await fetch(`/api/adminmaster/company-billing?${params.toString()}`, {
        cache: "no-store",
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.message || "Unable to load billing information");
      setBilling(result);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load billing information");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadBilling();
    }, 0);
    // The panel intentionally loads once when opened; filters use Apply.
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [company.id]);

  const displayedInvoices = useMemo(() => billing?.invoices || [], [billing]);

  async function handleInvoiceAction(invoice: Invoice, action: string) {
    setBusyAction(`${action}-${invoice.id}`);
    setNotice("");
    try {
      const result = await postBillingAction(company.id, invoice.id, action);
      if (action === "copy_payment_link") {
        await copyText(result.paymentLink);
        setNotice("Payment link copied to the clipboard.");
      } else if (action === "open_payment_page") {
        window.open(result.paymentLink, "_blank", "noopener,noreferrer");
      } else if (action === "download_invoice_pdf") {
        window.open(result.invoicePdf, "_blank", "noopener,noreferrer");
      } else if (action === "refresh") {
        setNotice("Payment status refreshed from Stripe.");
        await loadBilling();
      }
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Unable to process invoice action");
    } finally {
      setBusyAction(null);
    }
  }

  const currentBilling = billing?.subscription;

  return (
    <div className="companies-modal-backdrop" onMouseDown={onClose} role="presentation">
      <section
        aria-labelledby="subscription-payments-title"
        aria-modal="true"
        className="companies-modal companies-billing-modal"
        onMouseDown={(event) => event.stopPropagation()}
        role="dialog"
      >
        <div className="companies-modal-header">
          <div>
            <p className="adminmaster-kicker">Subscription &amp; Payments</p>
            <h2 id="subscription-payments-title">{company.company_name}</h2>
            <span>{company.support_email || "No company email"}</span>
          </div>
          <button aria-label="Close subscription and payments" onClick={onClose} type="button">×</button>
        </div>

        {error ? <div className="adminmaster-login-error">{error}</div> : null}
        {notice ? <div className="adminmaster-success">{notice}</div> : null}

        {loading && !billing ? (
          <div className="adminmaster-empty">Loading live Stripe billing information…</div>
        ) : billing ? (
          <>
            <section className="billing-summary-grid" aria-label="Subscription summary">
              <div><span>Customer</span><strong>{billing.company.name || company.company_name}</strong><small>{billing.company.email || "No email"}</small></div>
              <div><span>Plan</span><strong>{currentBilling?.planName || "Not connected"}</strong><small>{currentBilling?.status || "Unknown"}</small></div>
              <div><span>Monthly amount</span><strong>{formatMoney(currentBilling?.amount || 0, currentBilling?.currency || "USD")}</strong><small>{currentBilling?.billingCycle || "Not available"}</small></div>
              <div><span>Current period</span><strong>{formatDate(currentBilling?.currentPeriodStart || null)}</strong><small>to {formatDate(currentBilling?.currentPeriodEnd || null)}</small></div>
              <div><span>Next billing date</span><strong>{formatDate(currentBilling?.nextBillingDate || null)}</strong><small>{currentBilling?.cancelAtPeriodEnd ? "Cancels at period end" : "Scheduled"}</small></div>
              <div><span>Outstanding amount</span><strong>{formatMoney(billing.summary.outstandingAmount, billing.summary.currency)}</strong><small>{billing.summary.invoiceCount} invoice{billing.summary.invoiceCount === 1 ? "" : "s"} shown</small></div>
            </section>

            <section className="adminmaster-panel billing-invoice-panel">
              <div className="adminmaster-panel-header">
                <div><h3>Invoice history</h3><span>Live status from Stripe</span></div>
                <button className="adminmaster-refresh" disabled={loading} onClick={loadBilling} type="button">Refresh all</button>
              </div>
              <div className="billing-filters">
                <input aria-label="Search invoice number" onChange={(event) => setInvoiceQuery(event.target.value)} placeholder="Invoice number" value={invoiceQuery} />
                <select aria-label="Filter payment status" onChange={(event) => setPaymentStatus(event.target.value)} value={paymentStatus}>
                  <option value="">All payment statuses</option>
                  <option value="open">Open</option>
                  <option value="failed">Failed</option>
                  <option value="processing">Processing</option>
                  <option value="paid">Paid</option>
                  <option value="draft">Draft</option>
                  <option value="void">Void</option>
                  <option value="uncollectible">Uncollectible</option>
                </select>
                <input aria-label="Filter billing period" onChange={(event) => setBillingPeriod(event.target.value)} placeholder="Billing period" value={billingPeriod} />
                <label className="billing-outstanding-filter"><input checked={outstandingOnly} onChange={(event) => setOutstandingOnly(event.target.checked)} type="checkbox" /> Outstanding only</label>
                <button className="adminmaster-button update" onClick={loadBilling} type="button">Apply</button>
              </div>

              {displayedInvoices.length ? (
                <div className="adminmaster-table-wrap">
                  <table className="adminmaster-table billing-invoice-table">
                    <thead><tr><th>Invoice</th><th>Billing period</th><th>Date</th><th>Total</th><th>Paid</th><th>Outstanding</th><th>Status</th><th>Failure reason</th><th>Actions</th></tr></thead>
                    <tbody>
                      {displayedInvoices.map((invoice) => {
                        const busy = (action: string) => busyAction === `${action}-${invoice.id}`;
                        const canPay = invoice.canCopyPaymentLink;
                        return (
                          <tr key={invoice.id}>
                            <td><strong>{invoice.invoiceNumber}</strong></td>
                            <td>{formatDate(invoice.billingPeriodStart)} – {formatDate(invoice.billingPeriodEnd)}</td>
                            <td>{formatDate(invoice.invoiceDate)}</td>
                            <td>{formatMoney(invoice.total, invoice.currency)}</td>
                            <td>{formatMoney(invoice.amountPaid, invoice.currency)}</td>
                            <td>{formatMoney(invoice.amountRemaining, invoice.currency)}</td>
                            <td><span className={`adminmaster-pill billing-status ${statusClass(invoice.paymentStatus)}`}>{invoice.paymentStatus}</span></td>
                            <td>{invoice.failureReason || "-"}</td>
                            <td>
                              <div className="billing-invoice-actions">
                                <button disabled={!canPay || Boolean(busyAction)} onClick={() => handleInvoiceAction(invoice, "copy_payment_link")} type="button">{busy("copy_payment_link") ? "Copying…" : "Copy payment link"}</button>
                                <button disabled={!invoice.canOpenPaymentPage || Boolean(busyAction)} onClick={() => handleInvoiceAction(invoice, "open_payment_page")} type="button">Open page</button>
                                <button disabled={!invoice.canDownloadPdf || Boolean(busyAction)} onClick={() => handleInvoiceAction(invoice, "download_invoice_pdf")} type="button">Invoice PDF</button>
                                <button disabled={Boolean(busyAction)} onClick={() => handleInvoiceAction(invoice, "refresh")} type="button">{busy("refresh") ? "Refreshing…" : "Refresh status"}</button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="adminmaster-empty">No invoices match these filters.</div>
              )}
            </section>
          </>
        ) : null}
      </section>
    </div>
  );
}
