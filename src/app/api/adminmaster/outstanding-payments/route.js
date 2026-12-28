import { NextResponse } from "next/server";
import pool from "@/lib/db_mysql";
import { getAdminMasterFromSession, hasAdminMasterPermission } from "@/lib/adminMasterAuth";
import { getFreshInvoice, getStripeClient } from "@/lib/stripeInvoiceBilling";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const admin = await getAdminMasterFromSession(request);
    if (!admin) return NextResponse.json({ message: "Master admin login required" }, { status: 401 });
    if (!hasAdminMasterPermission(admin, "billing.view")) {
      return NextResponse.json({ message: "You do not have permission to view billing information" }, { status: 403 });
    }

    const stripe = getStripeClient();
    if (!stripe) return NextResponse.json({ message: "Stripe is not configured" }, { status: 503 });

    const connection = await pool.getConnection();
    try {
      const [companies] = await connection.query(`
        SELECT
          c.id AS company_id,
          c.company_name,
          c.support_email,
          cs.stripe_customer_id,
          sp.plan_name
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
        WHERE cs.stripe_customer_id IS NOT NULL
        ORDER BY c.company_name ASC
      `);

      const rows = [];
      for (const company of companies) {
        try {
          const invoices = await stripe.invoices.list({
            customer: company.stripe_customer_id,
            limit: 100,
          });

          for (const invoice of invoices.data || []) {
            if (Number(invoice.amount_remaining || 0) <= 0) continue;
            const fresh = await getFreshInvoice(stripe, invoice.id);
            if (Number(fresh.normalized.amountRemaining || 0) <= 0) continue;
            rows.push({
              companyId: company.company_id,
              companyName: company.company_name,
              customerEmail: company.support_email,
              planName: company.plan_name,
              invoice: fresh.normalized,
            });
          }
        } catch (error) {
          console.warn("Unable to load outstanding invoices", company.company_id, error.message);
        }
      }

      const searchParams = new URL(request.url).searchParams;
      const query = String(searchParams.get("q") || "").trim().toLowerCase();
      const status = String(searchParams.get("status") || "").trim().toLowerCase();
      const filteredRows = rows.filter((row) => {
        const searchText = [
          row.companyName,
          row.customerEmail,
          row.invoice.invoiceNumber,
          row.planName,
        ].filter(Boolean).join(" ").toLowerCase();
        return (!query || searchText.includes(query)) &&
          (!status || row.invoice.paymentStatus.toLowerCase() === status);
      });

      return NextResponse.json({ rows: filteredRows, count: filteredRows.length }, {
        headers: { "Cache-Control": "no-store" },
      });
    } finally {
      connection.release();
    }
  } catch (error) {
    console.error("Adminmaster outstanding payments error:", error);
    return NextResponse.json({ message: error.message || "Unable to load outstanding payments" }, { status: 500 });
  }
}
