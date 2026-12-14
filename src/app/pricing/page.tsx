"use client";

import { FormEvent, Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Script from "next/script";
import '../style.css';
import logoMain from "../../assets/logo.png";
import logoft from "../../assets/logo-white.png";
import Image from 'next/image';
import Link from "next/link";
import Footer from "@/components/Footer/footer";
import Header from "@/components/Header/header";

// Plans, features and prices from the pricing sheet (hard-coded for now).
// `checkoutPlanName` must match an active plan_name in the database for checkout to work;
// Individual has none yet: it's a placeholder until the dev creates the plan in Stripe.
const pricingFeatures = [
  "Best agency commissions",
  "Online-direct payments",
  "Cabin blocking",
  "PDF quotations",
  "Leads CRM dashboard",
  "Ops support",
  "Backend ops system",
  "Sales support",
  "Cruise line & GSA/PSA connects",
  "Iframe integration",
  "B2C integration",
  "Payment gateway integration",
  "Brand theme customisation",
  "Marketing support",
  "AI bot (on web and WhatsApp)",
  "AI chatbot",
  "AI voicebot",
  "B2B integration",
  "User login integration",
  "API integration",
  "Midoffice integration",
  "CRM integration",
  "Cruise Analytics",
  "Price tracking",
  "Sub-agent B2C booking flow",
  "Dedicated agency IDs",
];

type PricingPlan = {
  name: string;
  price: string; // monthly price
  priceNote?: string; // small usage fee shown under the price
  checkoutPlanName?: string;
  recommended?: boolean;
  excludedFeatures?: string[]; // shown as not included (struck through in the sheet)
};

// Features each tier adds, so a plan excludes everything from a later tier.
const enterprisePlusOnly = [
  "Cruise Analytics",
  "Price tracking",
  "Sub-agent B2C booking flow",
  "Dedicated agency IDs",
];
const enterpriseUp = ["Midoffice integration", "CRM integration", ...enterprisePlusOnly];
const professionalUp = ["API integration", ...enterpriseUp];
const beginnerUp = ["B2B integration", "User login integration", ...professionalUp];
const individualExcluded = [
  "Iframe integration",
  "B2C integration",
  "Payment gateway integration",
  "Brand theme customisation",
  "Marketing support",
  "AI bot (on web and WhatsApp)",
  "AI chatbot",
  "AI voicebot",
  ...beginnerUp,
];

const pricingPlans: PricingPlan[] = [
  { name: "Individual", price: "$99", excludedFeatures: individualExcluded },
  { name: "Beginner", price: "$499", priceNote: "$0.25/trip summary", checkoutPlanName: "Beginner", excludedFeatures: beginnerUp },
  {
    name: "Professional",
    price: "$799",
    priceNote: "$7/booking",
    checkoutPlanName: "Professional",
    recommended: true,
    excludedFeatures: professionalUp,
  },
  { name: "Enterprise", price: "$1,299", priceNote: "$4/booking", checkoutPlanName: "Enterprise", excludedFeatures: enterprisePlusOnly },
  { name: "Enterprise +", price: "$3,960", checkoutPlanName: "CruiseStack Enterprise Plus" },
];

const CheckIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);

type AgentSummary = {
  companySlug?: string | null;
  name: string;
  email?: string | null;
};

const dashboardOrigin = "https://cruisestack.ai";

function agentDashboardHref(agent: AgentSummary) {
  if (!agent.companySlug) return "/dashboard";

  return `${dashboardOrigin}/agents/${encodeURIComponent(agent.companySlug)}/admin/dashboard`;
}

type CompanySubscriptionStatus = {
  billingCycle?: string | null;
  companyFound: boolean;
  companyName?: string | null;
  currentPeriodEnd?: string | null;
  currentPeriodStart?: string | null;
  dashboardUrl?: string | null;
  hasSubscription?: boolean;
  isActive: boolean;
  paymentMethod?: string | null;
  paymentStatus?: string | null;
  planName?: string | null;
  stripeStatus?: string | null;
};

function PricingNavActions() {
  const [agent, setAgent] = useState<AgentSummary | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadAgent() {
      try {
        const response = await fetch("/api/agent/me", {
          credentials: "include",
          cache: "no-store",
        });

        if (!active) return;

        if (!response.ok) {
          setAgent(null);
          return;
        }

        const data = await response.json();
        setAgent(
          data.authenticated
            ? {
                ...data.agent,
                companySlug: data.company?.slug || null,
              }
            : null,
        );
      } catch {
        if (active) setAgent(null);
      } finally {
        if (active) setCheckingSession(false);
      }
    }

    loadAgent();

    return () => {
      active = false;
    };
  }, []);

  async function handleLogout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoggingOut(true);

    await fetch("/api/agent/logout", {
      method: "POST",
      credentials: "include",
    });

    localStorage.removeItem("jwtToken");
    localStorage.removeItem("iframe_token");
    sessionStorage.removeItem("jwtToken");
    sessionStorage.removeItem("iframe_token");
    window.location.href = "/login";
  }

  if (checkingSession) {
    return (
      <div className="nav-actions">
        <span className="nav-user-skeleton">Checking session...</span>
      </div>
    );
  }

  if (!agent) {
    return (
      <div className="nav-actions d-none">
        <Link href="/login" className="btn-ghost">Login</Link>
        <Link href="/signup" className="btn-ghost">Sign Up</Link>
        <Link href="/bookdemo" className="btn-primary">Book a Demo</Link>
      </div>
    );
  }

  return (
    <div className="nav-actions d-none">
      <Link href={agentDashboardHref(agent)} className="nav-user-name">
        {agent.name}
      </Link>
      <form className="nav-logout-form" onSubmit={handleLogout}>
        <button className="btn-ghost" type="submit" disabled={loggingOut}>
          {loggingOut ? "Logging out..." : "Logout"}
        </button>
      </form>
    </div>
  );
}

function PricingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const companySlug = searchParams?.get("company") || undefined;
  const payTestActive =
    companySlug === "travel-days" && searchParams?.get("pay_test") === "1";
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">("monthly");
  const [subscriptionStatus, setSubscriptionStatus] =
    useState<CompanySubscriptionStatus | null>(null);
  const [checkingSubscription, setCheckingSubscription] = useState(Boolean(companySlug));
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactMobile, setContactMobile] = useState("");
  const [checkoutPlan, setCheckoutPlan] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState("");

  async function startCheckout(planName: string) {
    setCheckoutPlan(planName);
    setCheckoutError("");

    try {
      const response = await fetch("/api/stripe/create-checkout-session", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planName }),
      });

      const data = await response.json();

      if (response.status === 401) {
        const nextParams = new URLSearchParams();
        if (companySlug) nextParams.set("company", companySlug);
        nextParams.set("plan", planName);
        const next = `/pricing?${nextParams.toString()}`;
        router.push(`/signup?next=${encodeURIComponent(next)}`);
        return;
      }

      if (!response.ok || !data.url) {
        throw new Error(data.message || "Unable to start checkout");
      }

      window.location.assign(data.url);
    } catch (error) {
      setCheckoutError(error instanceof Error ? error.message : "Unable to start checkout");
      setCheckoutPlan(null);
    }
  }
  const manualPaymentUrl = (cycle: "monthly" | "yearly") => {
    const params = new URLSearchParams({
      manual: "1",
      billing_cycle: cycle,
    });

    if (companySlug) {
      params.set("company", companySlug);
    }

    return `/success?${params.toString()}`;
  };



  const hasExistingSubscription = Boolean(subscriptionStatus?.hasSubscription);
  const paymentsHidden = Boolean(
    subscriptionStatus?.isActive || hasExistingSubscription,
  );
  const hidePlanSelection = Boolean(
    companySlug && (checkingSubscription || hasExistingSubscription),
  );

  useEffect(() => {
    let active = true;

    async function loadSubscriptionStatus() {
      if (!companySlug) {
        setCheckingSubscription(false);
        setSubscriptionStatus(null);
        return;
      }

      setCheckingSubscription(true);

      try {
        const response = await fetch(
          `/api/company-subscription-status?company=${encodeURIComponent(companySlug)}`,
          { cache: "no-store" },
        );

        if (!active) return;

        if (!response.ok) {
          setSubscriptionStatus(null);
          return;
        }

        setSubscriptionStatus(await response.json());
      } catch {
        if (active) setSubscriptionStatus(null);
      } finally {
        if (active) setCheckingSubscription(false);
      }
    }

    loadSubscriptionStatus();

    return () => {
      active = false;
    };
  }, [companySlug]);


  return (
     <main className="cruise-page-body">
      <Header/>
      <nav style={{display:'none'}}>
        <div className='container-nav'>
          <Link href="/" className="nav-logo">
              <Image src={logoMain} alt="cruisestack.ai" width={190}/>
          </Link>
          <ul className="nav-links">
            <li><a href="/product">Product</a></li>
            <li><a href="/solutions">Solutions </a></li>
            <li><a href="/resources">Resources </a></li>
            <li><a href="/company">Company </a></li>
          </ul>

          <PricingNavActions />
        </div>
      </nav>

      <div className="pricing-page">
        <section className="pricing-hero" style={{marginBottom:24}}>

          <h1>Simple, transparent & scalable pricing</h1>
          <p>Pay as your business grows.</p>

        </section>

        {payTestActive ? (
          <>
            <Script
              async
              src="https://js.stripe.com/v3/buy-button.js"
              strategy="afterInteractive"
            />
            <section className="pricing-hero" style={{ marginBottom: 40 }}>
              <h2>$1 test payment</h2>
              <p>Internal test button - Silver plan, $1.</p>
              <div className="stripe-button-wrapper">
                <stripe-buy-button
                  buy-button-id="buy_btn_1Te6QOEmqvBXj5NHQ6BVpdva"
                  publishable-key="pk_live_51GJbyfEmqvBXj5NHMQL7JwIH8XpeW0PnZn4LvhWKI2ZntEo3gcsorswHdiwWTGcKB8dG8ICB8lCPirX2DEq1U5n400CCAPWkPb"
                ></stripe-buy-button>
              </div>
            </section>
          </>
        ) : null}

        {!payTestActive && companySlug && checkingSubscription ? (
          <section className="pricing-subscription-card">
            <span>Checking subscription</span>
            <strong>Please wait...</strong>
          </section>
        ) : null}

        {!payTestActive && companySlug && subscriptionStatus?.companyFound === false ? (
          <section className="pricing-subscription-card warning">
            <span>Company not found</span>
            <strong>{companySlug}</strong>
            <p>Please create the company account before choosing a plan.</p>
            <Link href="/signup" className="pricing-dashboard-button">
              Create company
            </Link>
          </section>
        ) : null}

        {subscriptionStatus?.isActive ? (
          <section className="pricing-subscription-card active">
            <span>Subscription active</span>
            <strong>
              {subscriptionStatus.companyName || companySlug} -{" "}
              {subscriptionStatus.planName || "Active plan"}
            </strong>
            <p>
              Payment: {subscriptionStatus.paymentMethod || "stripe"} /{" "}
              {subscriptionStatus.paymentStatus || subscriptionStatus.stripeStatus || "active"}
            </p>
            <Link
              href={subscriptionStatus.dashboardUrl || `/api/company-dashboard?company=${companySlug}`}
              className="pricing-dashboard-button"
            >
              Continue to dashboard
            </Link>
          </section>
        ) : null}

        {!payTestActive &&
        companySlug &&
        !checkingSubscription &&
        subscriptionStatus?.companyFound &&
        !subscriptionStatus.isActive &&
        !subscriptionStatus.hasSubscription ? (
          <section className="pricing-subscription-card warning">
            <span>Subscription not active</span>
            <strong>{subscriptionStatus.companyName || companySlug}</strong>
            <p>
              We could not find an active subscription for this company. If
              your subscription is handled manually, please contact our
              representative to activate your dashboard access.
            </p>
          </section>
        ) : null}

        {!payTestActive &&
        companySlug &&
        !checkingSubscription &&
        subscriptionStatus?.companyFound &&
        !subscriptionStatus.isActive &&
        subscriptionStatus.hasSubscription ? (
          <section className="pricing-subscription-card warning">
            <span>Subscription payment pending</span>
            <strong>
              {subscriptionStatus.companyName || companySlug} -{" "}
              {subscriptionStatus.planName || "Selected plan"}
            </strong>
            <p>
              Billing cycle: {subscriptionStatus.billingCycle || "Not available"}
              {" · "}Payment method:{" "}
              {subscriptionStatus.paymentMethod || "stripe"}
            </p>
            <p>
              Your subscription payment is currently{" "}
              {subscriptionStatus.stripeStatus ||
                subscriptionStatus.paymentStatus ||
                "pending"}
              , so dashboard access is temporarily unavailable. Please complete
              the payment or contact our representative for assistance.
            </p>
          </section>
        ) : null}
        {checkoutError ? <div className="form-alert error">{checkoutError}</div> : null}
  {/* <div
  className="billing-toggle"
  style={{
    width: '100%',
    marginBottom: '3.5rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '.6rem',
    fontFamily: 'sans-serif'
   
  }}
>
 
  <span
    onClick={() => setBillingCycle("monthly")}
    style={{
      fontSize: '1rem',
      fontWeight: '500',
      color: '#000000',
      cursor: 'pointer',
      userSelect: 'none'
    }}
  >
    Monthly
  </span>

 
  <div
    onClick={() => setBillingCycle(billingCycle === "monthly" ? "annual" : "monthly")}
    style={{
      width: '40px',
      height: '22px',
      backgroundColor: '#4d82f3',
      borderRadius: '20px',
      position: 'relative',
      cursor: 'pointer',
      boxShadow: '0 2px 4px rgba(0,0,0,0.15)',
      transition: 'background-color 0.2s ease'
    }}
  >
   
    <div
      style={{
        width: '18px',
        height: '18px',
        backgroundColor: '#ffffff',
        borderRadius: '50%',
        position: 'absolute',
        top: '2px',
        left: billingCycle === "monthly" ? '2px' : '20px',
        transition: 'left 0.2s ease-in-out',
        boxShadow: '0 1px 3px rgba(0,0,0,0.2)'
      }}
    />
  </div>

 
  <span
    onClick={() => setBillingCycle("annual")}
    style={{
      fontSize: '1rem',
      fontWeight: '500',
      color: '#000000',
      cursor: 'pointer',
      userSelect: 'none'
    }}
  >
    Annual
  </span>
  <span className="save_badge">Save 20%</span>
</div> */}

        <section
          className="pricing-compare"
          style={hidePlanSelection ? { display: "none" } : undefined}
        >
          <div className="pricing-compare-scroll">
            <table className="pricing-compare-table">
              <thead>
                <tr>
                  <th scope="col" className="pricing-compare-corner">
                    <span className="sr-only">Features</span>
                  </th>
                  {pricingPlans.map((plan) => (
                    <th
                      key={plan.name}
                      scope="col"
                      className={plan.recommended ? "is-recommended" : undefined}
                    >
                      {plan.recommended ? (
                        <span className="pricing-compare-badge">Recommended</span>
                      ) : null}
                      <span className="pricing-compare-plan">{plan.name}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pricingFeatures.map((feature) => (
                  <tr key={feature}>
                    <th scope="row">{feature}</th>
                    {pricingPlans.map((plan) => {
                      const included = !plan.excludedFeatures?.includes(feature);
                      return (
                        <td
                          key={plan.name}
                          className={plan.recommended ? "is-recommended" : undefined}
                        >
                          {included ? (
                            <span className="pricing-compare-check">
                              <CheckIcon />
                              <span className="sr-only">Included</span>
                            </span>
                          ) : (
                            <span className="pricing-compare-dash" aria-label="Not included">
                              -
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}

                <tr className="pricing-compare-price">
                  <th scope="row">Price</th>
                  {pricingPlans.map((plan) => (
                    <td
                      key={plan.name}
                      className={plan.recommended ? "is-recommended" : undefined}
                    >
                      <span className="pricing-compare-amount">{plan.price}/month</span>
                      {plan.priceNote ? (
                        <span className="pricing-compare-note">{plan.priceNote}</span>
                      ) : null}
                    </td>
                  ))}
                </tr>

                <tr className="pricing-compare-actions">
                  <th scope="row">
                    <span className="sr-only">Choose a plan</span>
                  </th>
                  {pricingPlans.map((plan) => (
                    <td
                      key={plan.name}
                      className={plan.recommended ? "is-recommended" : undefined}
                    >
                      {paymentsHidden ? (
                        <div className="pricing-plan-active-note">
                          Current subscription is active
                        </div>
                      ) : (
                        <button
                          type="button"
                          className={`pricing-compare-button${plan.recommended ? " is-primary" : ""}`}
                          disabled={
                            Boolean(plan.checkoutPlanName) &&
                            (checkoutPlan !== null || checkingSubscription)
                          }
                          onClick={
                            plan.checkoutPlanName
                              ? () => startCheckout(plan.checkoutPlanName as string)
                              : undefined // placeholder: no checkout yet
                          }
                        >
                          {checkoutPlan && checkoutPlan === plan.checkoutPlanName
                            ? "Opening secure checkout..."
                            : "Select"}
                        </button>
                      )}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {!paymentsHidden ? (
        <section className="manual-payment-section">
          <div className="manual-payment-box">
            {/* <div className="manual-payment-divider">
              <span>OR</span>
            </div> */}
            <p>
              </p>

            {companySlug ? (
              <div className="manual-payment-actions" style={{display:'flex',justifyContent:'center'}}>
                <Link href={manualPaymentUrl("monthly")} className="manual-payment-button">
                   Need a longer 21-day free trial?
                </Link> 
               {/* <Link href={manualPaymentUrl("yearly")} className="manual-payment-button">
                  Yearly
                </Link> */}

              </div>
            ) : (
              <Link href="/signup?plan=professional" className="manual-payment-button manual-payment-wide">
              Need a longer 21-day free trial?
              </Link>
            )}
          </div>
        </section>
        ) : null}

        {contactModalOpen ? (
          <div
            className="contact-modal-overlay"
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              width: '100vw',
              height: '100vh',
              backgroundColor: 'rgba(0,0,0,0.45)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 999,
              padding: '1rem',
            }}
          >
            <div
              className="contact-modal"
              style={{
                width: '100%',
                maxWidth: '420px',
                backgroundColor: '#fff',
                borderRadius: '16px',
                boxShadow: '0 20px 60px rgba(0,0,0,0.15)',
                padding: '1.5rem',
                position: 'relative',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem' }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: '1.5rem' }}>Get in touch</h2>
                  <p style={{ margin: '0.5rem 0 0', color: '#555' }}>
                    Share your details and we will contact you soon.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setContactModalOpen(false)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#333',
                    fontSize: '1.5rem',
                    cursor: 'pointer',
                    lineHeight: 1,
                  }}
                  aria-label="Close contact form"
                >
                  ×
                </button>
              </div>

              <form style={{ marginTop: '1.25rem', display: 'grid', gap: '1rem' }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '12px', color: '#333' }}>
                  Name
                  <input
                    type="text"
                    value={contactName}
                    onChange={(event) => setContactName(event.target.value)}
                    placeholder="Your name"
                    style={{ padding: '0.75rem 0.85rem', borderRadius: '8px', border: '1px solid #ccc', width: '100%',fontSize:'15px' }}
                  />
                </label>

                <label style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '12px', color: '#333' }}>
                  Email
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(event) => setContactEmail(event.target.value)}
                    placeholder="you@example.com"
                    style={{ padding: '0.75rem 0.85rem', borderRadius: '8px', border: '1px solid #ccc', width: '100%',fontSize:'15px' }}
                  />
                </label>

                <label style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '12px', color: '#333' }}>
                  Mobile
                  <input
                    type="tel"
                    value={contactMobile}
                    onChange={(event) => setContactMobile(event.target.value)}
                    placeholder="+1 123 456 7890"
                    style={{ padding: '0.75rem 0.85rem', borderRadius: '8px', border: '1px solid #ccc', width: '100%',fontSize:'15px' }}
                  />
                </label>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>

                  <button
                     className="btn-primary"
                    type="button"
                    onClick={() => setContactModalOpen(false)}

                  >
                    Submit
                  </button>
                </div>
              </form>
            </div>
          </div>
        ) : null}
      </div>

     <Footer/>
    </main>
  );
}

export default function PricingPage() {
  return (
    <Suspense fallback={null}>
      <PricingContent />
    </Suspense>
  );
}
