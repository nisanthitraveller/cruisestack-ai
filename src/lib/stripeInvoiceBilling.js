import Stripe from "stripe";

export function getStripeClient() {
  const secretKey = String(process.env.STRIPE_SECRET_KEY || "").trim();
  return secretKey ? new Stripe(secretKey) : null;
}

export function stripeObjectId(value) {
  return typeof value === "string" ? value : value?.id || null;
}

function amountInMajorUnits(value) {
  return typeof value === "number" ? value / 100 : 0;
}

function paymentIntentStatus(paymentIntent) {
  return typeof paymentIntent?.status === "string"
    ? paymentIntent.status.toLowerCase()
    : "";
}

function paymentFailureMessage(invoice, paymentIntent) {
  return (
    invoice?.last_payment_error?.message ||
    invoice?.last_finalization_error?.message ||
    paymentIntent?.last_payment_error?.message ||
    paymentIntent?.cancellation_reason ||
    null
  );
}

export function invoicePaymentStatus(invoice, paymentIntent = null) {
  const status = String(invoice?.status || "").toLowerCase();
  const intentStatus = paymentIntentStatus(paymentIntent);

  if (invoice?.paid || status === "paid") return "Paid";
  if (status === "void") return "Void";
  if (status === "uncollectible") return "Uncollectible";
  if (status === "draft") return "Draft";
  if (["processing", "requires_action"].includes(intentStatus)) {
    return "Processing";
  }
  if (paymentFailureMessage(invoice, paymentIntent)) return "Failed";
  if (status === "open" && Number(invoice?.amount_remaining || 0) > 0) {
    return "Open";
  }
  return status ? status.charAt(0).toUpperCase() + status.slice(1) : "Unknown";
}

export function normalizeInvoice(invoice, paymentIntent = null) {
  const paymentStatus = invoicePaymentStatus(invoice, paymentIntent);
  const amountRemaining = Number(invoice?.amount_remaining || 0);
  const amountPaid = Number(invoice?.amount_paid || 0);
  const total = Number(invoice?.total || invoice?.amount_due || 0);

  return {
    id: invoice.id,
    invoiceNumber: invoice.number || invoice.id,
    billingPeriodStart: invoice.period_start
      ? new Date(invoice.period_start * 1000).toISOString()
      : null,
    billingPeriodEnd: invoice.period_end
      ? new Date(invoice.period_end * 1000).toISOString()
      : null,
    invoiceDate: invoice.created
      ? new Date(invoice.created * 1000).toISOString()
      : null,
    total: amountInMajorUnits(total),
    amountPaid: amountInMajorUnits(amountPaid),
    amountRemaining: amountInMajorUnits(amountRemaining),
    currency: String(invoice.currency || "usd").toUpperCase(),
    paymentStatus,
    failureReason: paymentFailureMessage(invoice, paymentIntent),
    hostedInvoiceUrl: invoice.hosted_invoice_url || null,
    invoicePdf: invoice.invoice_pdf || null,
    subscriptionId: stripeObjectId(invoice.subscription) ||
      stripeObjectId(invoice.parent?.subscription_details?.subscription),
    customerId: stripeObjectId(invoice.customer),
    canCopyPaymentLink: ["Open", "Failed"].includes(paymentStatus) &&
      amountRemaining > 0 && Boolean(invoice.hosted_invoice_url),
    canOpenPaymentPage: Boolean(invoice.hosted_invoice_url),
    canDownloadPdf: Boolean(invoice.invoice_pdf),
  };
}

export async function getInvoicePaymentIntent(stripe, invoice) {
  let paymentIntent = null;

  try {
    if (stripe.invoicePayments?.list) {
      const payments = await stripe.invoicePayments.list({
        invoice: invoice.id,
        limit: 10,
        expand: ["data.payment.payment_intent"],
      });
      const payment = (payments.data || [])
        .sort((left, right) => Number(right.created || 0) - Number(left.created || 0))
        .find((entry) => entry?.payment?.payment_intent);
      paymentIntent = payment?.payment?.payment_intent || null;
    }
  } catch (error) {
    console.warn("Unable to retrieve Stripe invoice payments", invoice.id, error.message);
  }

  const paymentIntentId = stripeObjectId(paymentIntent) || stripeObjectId(invoice.payment_intent);
  if (paymentIntent && typeof paymentIntent === "object") return paymentIntent;
  if (!paymentIntentId || !stripe.paymentIntents?.retrieve) return null;

  try {
    return await stripe.paymentIntents.retrieve(paymentIntentId);
  } catch (error) {
    console.warn("Unable to retrieve Stripe payment intent", paymentIntentId, error.message);
    return null;
  }
}

export async function getFreshInvoice(stripe, invoiceId) {
  const invoice = await stripe.invoices.retrieve(invoiceId, {
    expand: ["payment_intent"],
  });
  const paymentIntent = await getInvoicePaymentIntent(stripe, invoice);
  return { invoice, paymentIntent, normalized: normalizeInvoice(invoice, paymentIntent) };
}
