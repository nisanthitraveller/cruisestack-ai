import { NextResponse } from "next/server";
import pool from "@/lib/db_mysql";
import {
  getAdminMasterFromSession,
  hasAdminMasterPermission,
} from "@/lib/adminMasterAuth";
import {
  getFreshInvoice,
  getStripeClient,
  normalizeInvoice,
  stripeObjectId,
} from "@/lib/stripeInvoiceBilling";

export const dynamic = "force-dynamic";

function errorResponse(message, status = 400) {
  return NextResponse.json({ message }, { status });
}

function dateFromStripeTimestamp(timestamp) {
  return timestamp ? new Date(timestamp * 1000).toISOString() : null;
}

function moneyFromCents(value) {
  return typeof value === "number" ? value / 100 : 0;
}

async function findCompanyBilling(connection, companyId) {
  const [rows] = await connection.query(
    `
      SELECT
        c.id AS company_id,
        c.company_name,
        c.slug,
        c.support_email,
        cs.id AS subscription_row_id,
        cs.stripe_customer_id,
        cs.stripe_subscription_id,
        cs.stripe_status,
        cs.payment_status,
        cs.current_period_start,
        cs.current_period_end,
        cs.cancel_at_period_end,
        cs.billing_cycle,
        sp.plan_name,
        sp.monthly_booking_limit,
        sp.booking_fee,
        sp.trip_summary_fee
      FROM companies c
      LEFT JOIN company_subscriptions cs
        ON cs.id = (
          SELECT latest_cs.id
          FROM company_subscriptions latest_cs
          WHERE latest_cs.company_id = c.id
          ORDER BY latest_cs.id DESC
          LIMIT 1
        )
      LEFT JOIN subscription_plans sp ON sp.id = cs.plan_id
      WHERE c.id = ?
      LIMIT 1
    `,
    [companyId],
  );

  return rows[0] || null;
}

function filterInvoices(invoices, searchParams) {
  const invoiceNumber = String(searchParams.get("invoiceNumber") || "")
    .trim()
    .toLowerCase();
  const paymentStatus = String(searchParams.get("paymentStatus") || "")
    .trim()
    .toLowerCase();
  const billingPeriod = String(searchParams.get("billingPeriod") || "")
    .trim()
    .toLowerCase();
  const outstandingOnly = searchParams.get("outstanding") === "1";

  return invoices.filter((invoice) => {
    const matchesInvoice = !invoiceNumber ||
      String(invoice.invoiceNumber || "").toLowerCase().includes(invoiceNumber);
    const matchesStatus = !paymentStatus ||
      String(invoice.paymentStatus || "").toLowerCase() === paymentStatus;
    const matchesPeriod = !billingPeriod ||
      `${invoice.billingPeriodStart || ""} ${invoice.billingPeriodEnd || ""}`
        .toLowerCase()
        .includes(billingPeriod);
    const matchesOutstanding = !outstandingOnly || invoice.amountRemaining > 0;

    return matchesInvoice && matchesStatus && matchesPeriod && matchesOutstanding;
  });
}

async function loadBillingData(stripe, company, searchParams) {
  if (!company.stripe_customer_id) {
    return {
      company: {
        id: company.company_id,
        name: company.company_name,
        email: company.support_email,
      },
      subscription: {
        planName: company.plan_name,
        status: company.stripe_status || company.payment_status || "Not connected",
        amount: 0,
        currency: "USD",
        billingCycle: company.billing_cycle,
        currentPeriodStart: company.current_period_start,
        currentPeriodEnd: company.current_period_end,
        nextBillingDate: company.current_period_end,
        cancelAtPeriodEnd: Boolean(company.cancel_at_period_end),
      },
      invoices: [],
      summary: { outstandingAmount: 0, currency: "USD", invoiceCount: 0 },
    };
  }

  const customer = await stripe.customers.retrieve(company.stripe_customer_id);
  if (customer.deleted) {
    throw new Error("The Stripe customer is no longer available");
  }

  let subscription = null;
  if (company.stripe_subscription_id) {
    subscription = await stripe.subscriptions.retrieve(company.stripe_subscription_id, {
      expand: ["items.data.price.product"],
    });
  }

  const price = subscription?.items?.data?.[0]?.price;
  const quantity = Number(subscription?.items?.data?.[0]?.quantity || 1);
  const subscriptionAmount = Number(price?.unit_amount || 0) * quantity;
  const invoiceList = await stripe.invoices.list({
    customer: company.stripe_customer_id,
    limit: 100,
  });

  const invoices = await Promise.all(
    (invoiceList.data || []).map(async (invoice) => {
      try {
        return (await getFreshInvoice(stripe, invoice.id)).normalized;
      } catch (error) {
        console.warn("Unable to refresh Stripe invoice", invoice.id, error.message);
        return normalizeInvoice(invoice);
      }
    }),
  );
  const filteredInvoices = filterInvoices(invoices, searchParams);
  const currency = String(price?.currency || invoices[0]?.currency || "usd").toUpperCase();

  return {
    company: {
      id: company.company_id,
      name: customer.name || company.company_name,
      email: customer.email || company.support_email,
    },
    subscription: {
      planName: company.plan_name || price?.nickname || "Subscription",
      status: subscription?.status || company.stripe_status || "Unknown",
      amount: moneyFromCents(subscriptionAmount),
      currency,
      billingCycle: price?.recurring?.interval || company.billing_cycle || "month",
      currentPeriodStart: dateFromStripeTimestamp(subscription?.current_period_start) || company.current_period_start,
      currentPeriodEnd: dateFromStripeTimestamp(subscription?.current_period_end) || company.current_period_end,
      nextBillingDate: dateFromStripeTimestamp(subscription?.current_period_end) || company.current_period_end,
      cancelAtPeriodEnd: Boolean(subscription?.cancel_at_period_end || company.cancel_at_period_end),
    },
    invoices: filteredInvoices,
    summary: {
      outstandingAmount: invoices.reduce(
        (total, invoice) => total + Number(invoice.amountRemaining || 0),
        0,
      ),
      currency,
      invoiceCount: invoices.length,
    },
  };
}

async function verifyInvoiceOwnership(stripe, company, invoiceId) {
  if (!company.stripe_customer_id) {
    throw Object.assign(new Error("This company has no Stripe customer"), { statusCode: 409 });
  }

  const fresh = await getFreshInvoice(stripe, invoiceId);
  const invoiceCustomerId = stripeObjectId(fresh.invoice.customer);
  const invoiceSubscriptionId = fresh.normalized.subscriptionId;

  if (invoiceCustomerId !== company.stripe_customer_id) {
    throw Object.assign(new Error("Invoice does not belong to this company"), { statusCode: 403 });
  }
  if (
    company.stripe_subscription_id &&
    invoiceSubscriptionId &&
    invoiceSubscriptionId !== company.stripe_subscription_id
  ) {
    throw Object.assign(new Error("Invoice does not belong to this subscription"), { statusCode: 403 });
  }

  return fresh;
}

async function auditInvoiceAction(connection, admin, companyId, invoiceId, action) {
  await connection.query(
    `
      INSERT INTO stripe_invoice_link_audit
        (admin_email, company_id, stripe_invoice_id, action)
      VALUES (?, ?, ?, ?)
    `,
    [admin.email || admin.user_id || "master-admin", companyId, invoiceId, action],
  );
}

export async function GET(request) {
  let connection;

  try {
    const admin = await getAdminMasterFromSession(request);
    if (!admin) return errorResponse("Master admin login required", 401);
    if (!hasAdminMasterPermission(admin, "billing.view")) {
      return errorResponse("You do not have permission to view billing information", 403);
    }

    const companyId = Number(new URL(request.url).searchParams.get("companyId") || 0);
    if (!companyId) return errorResponse("companyId is required");

    const stripe = getStripeClient();
    if (!stripe) return errorResponse("Stripe is not configured", 503);

    connection = await pool.getConnection();
    const company = await findCompanyBilling(connection, companyId);
    if (!company) return errorResponse("Company was not found", 404);

    return NextResponse.json(
      await loadBillingData(stripe, company, new URL(request.url).searchParams),
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Adminmaster company billing GET error:", error);
    return errorResponse(error.message || "Unable to load billing information", error.statusCode || 500);
  } finally {
    if (connection) connection.release();
  }
}

export async function POST(request) {
  let connection;

  try {
    const admin = await getAdminMasterFromSession(request);
    if (!admin) return errorResponse("Master admin login required", 401);

    const body = await request.json();
    const action = String(body.action || "");
    const companyId = Number(body.companyId || 0);
    const invoiceId = String(body.invoiceId || "").trim();
    const permission = action === "copy_payment_link"
      ? "billing.copy_payment_link"
      : "billing.view";

    if (!hasAdminMasterPermission(admin, permission)) {
      return errorResponse("You do not have permission for this billing action", 403);
    }
    if (!companyId || !invoiceId || !["copy_payment_link", "refresh", "open_payment_page", "download_invoice_pdf"].includes(action)) {
      return errorResponse("Invalid billing action");
    }

    const stripe = getStripeClient();
    if (!stripe) return errorResponse("Stripe is not configured", 503);

    connection = await pool.getConnection();
    const company = await findCompanyBilling(connection, companyId);
    if (!company) return errorResponse("Company was not found", 404);

    const fresh = await verifyInvoiceOwnership(stripe, company, invoiceId);
    const invoice = fresh.normalized;

    if (action === "copy_payment_link") {
      if (!invoice.canCopyPaymentLink) {
        return errorResponse(
          invoice.paymentStatus === "Processing"
            ? "Payment is still processing"
            : invoice.paymentStatus === "Draft"
              ? "Draft invoices cannot be paid yet"
              : invoice.paymentStatus === "Paid"
                ? "This invoice has already been paid"
                : "This invoice is not currently eligible for payment",
          409,
        );
      }

      await auditInvoiceAction(connection, admin, companyId, invoiceId, "copy_payment_link");
      return NextResponse.json({ paymentLink: invoice.hostedInvoiceUrl, invoice });
    }

    if (action === "open_payment_page") {
      if (!invoice.hostedInvoiceUrl) return errorResponse("Stripe has no hosted payment page for this invoice", 409);
      await auditInvoiceAction(connection, admin, companyId, invoiceId, "open_payment_page");
      return NextResponse.json({ paymentLink: invoice.hostedInvoiceUrl, invoice });
    }

    if (action === "download_invoice_pdf") {
      if (!invoice.invoicePdf) return errorResponse("Stripe has no PDF for this invoice", 409);
      return NextResponse.json({ invoicePdf: invoice.invoicePdf, invoice });
    }

    return NextResponse.json({ invoice });
  } catch (error) {
    console.error("Adminmaster company billing POST error:", error);
    return errorResponse(error.message || "Unable to process billing action", error.statusCode || 500);
  } finally {
    if (connection) connection.release();
  }
}
