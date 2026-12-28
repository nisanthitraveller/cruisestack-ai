import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getAdminMasterFromSession } from "@/lib/adminMasterAuth";
import ApiUsageClient from "./ApiUsageClient";
import "../adminmaster.css";

export const dynamic = "force-dynamic";

export default async function AdminMasterApiUsagePage() {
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
            <Link href="/adminmaster/outstanding-payments">Outstanding payments</Link>
            <Link className="active" href="/adminmaster/api-usage">API usage</Link>
            <Link href="/adminmaster/subscription-plans">Subscription plans</Link>
            <Link href="/adminmaster/billing-usage">Billing usage</Link>
            <Link href="/adminmaster/email-config">Email configuration</Link>
            <Link href="/adminmaster/direct-booking">Direct booking</Link>
            <Link href="/adminmaster/odysseus-certification">Odysseus certification</Link>
            <form action="/api/adminmaster/logout" method="post"><button type="submit">Logout</button></form>
          </nav>
        </aside>
        <section className="adminmaster-content">
          <header className="adminmaster-header">
            <div><p className="adminmaster-kicker">API monitoring</p><h1>API usage</h1><p>Track documented CruiseStack API calls by company.</p></div>
            <span className="adminmaster-user">Logged in as {admin.name || admin.email}</span>
          </header>
          <ApiUsageClient />
        </section>
      </div>
    </main>
  );
}
