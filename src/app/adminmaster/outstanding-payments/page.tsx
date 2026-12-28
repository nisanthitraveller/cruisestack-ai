import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getAdminMasterFromSession } from "@/lib/adminMasterAuth";
import OutstandingPaymentsClient from "./OutstandingPaymentsClient";
import "../adminmaster.css";

export const dynamic = "force-dynamic";

export default async function OutstandingPaymentsPage() {
  const admin = await getAdminMasterFromSession(await cookies());
  if (!admin) redirect("/adminmaster/login");

  return (
    <main className="adminmaster-page">
      <div className="adminmaster-shell">
        <aside className="adminmaster-sidebar">
          <div className="adminmaster-brand"><span>CruiseStack</span><strong>Master Admin</strong></div>
          <nav className="adminmaster-nav" aria-label="Master admin navigation">
            <Link href="/adminmaster/subscriptions">Manual payments</Link>
            <Link href="/adminmaster/online-payment">Online payments</Link>
            <Link href="/adminmaster/commission-control">Commission Control</Link>
            <Link href="/adminmaster/companies">Companies</Link>
            <Link className="active" href="/adminmaster/outstanding-payments">Outstanding payments</Link>
            <Link href="/adminmaster/subscription-plans">Subscription plans</Link>
            <Link href="/adminmaster/billing-usage">Billing usage</Link>
            <Link href="/adminmaster/email-config">Email configuration</Link>
            <form action="/api/adminmaster/logout" method="post"><button type="submit">Logout</button></form>
          </nav>
        </aside>
        <section className="adminmaster-content">
          <header className="adminmaster-header">
            <div><p className="adminmaster-kicker">Subscription follow-up</p><h1>Outstanding payments</h1><p>Find unpaid invoices and copy the existing Stripe payment page securely.</p></div>
            <span className="adminmaster-user">Logged in as {admin.name || admin.email}</span>
          </header>
          <OutstandingPaymentsClient />
        </section>
      </div>
    </main>
  );
}
