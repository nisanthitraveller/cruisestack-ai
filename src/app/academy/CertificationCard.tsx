"use client";

import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import styles from "./academy.module.css";
import { ArrowRight } from "./icons";
import certificateImg from "../../assets/certificate.svg";

// Enrolment confirmation on module pages. Hidden on normal visits: it only shows after
// enrolling, when the enrolment page (or the confirmation email) sends the visitor to
// `/academy/<module>?certification=success#certification`, with a button to the exam's
// Google Form.

type Props = {
  moduleTitle: string;
  examUrl: string;
};

export default function CertificationCard({ moduleTitle, examUrl }: Props) {
  const params = useSearchParams();
  const checkout = params?.get("certification") === "checkout";
  const sessionId = params?.get("session_id");
  const [success, setSuccess] = useState(
    params?.get("certification") === "success",
  );
  const [error, setError] = useState("");

  useEffect(() => {
    if (!checkout || !sessionId) return;
    fetch("/api/academy/certification/complete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId }),
    })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok || result.status !== "success") {
          throw new Error(result.message || "Unable to confirm payment");
        }
        setSuccess(true);
        window.history.replaceState(
          null,
          "",
          `${window.location.pathname}?certification=success#certification`,
        );
      })
      .catch((reason) =>
        setError(reason instanceof Error ? reason.message : "Unable to confirm payment"),
      );
  }, [checkout, sessionId]);

  if (error) {
    return (
      <section id="certification" className={styles.cert} aria-live="polite">
        <div className={styles.certBody}>
          <h2 className={styles.certTitle}>We could not confirm your payment</h2>
          <p>{error} Please refresh this page or contact support.</p>
        </div>
      </section>
    );
  }

  if (checkout && !success) {
    return (
      <section id="certification" className={styles.cert} aria-live="polite">
        <div className={styles.certBody}>
          <h2 className={styles.certTitle}>Confirming your payment…</h2>
          <p>Please keep this page open while we confirm your enrolment.</p>
        </div>
      </section>
    );
  }

  if (!success) return null;

  return (
    <section id="certification" className={styles.cert} aria-live="polite">
      <div className={styles.certArt} aria-hidden="true">
        <Image src={certificateImg} alt="" />
      </div>
      <div className={styles.certBody}>
        <span className={styles.certEyebrow}>Certification program</span>
        <h2 className={styles.certTitle}>
          <span className={styles.certTick} aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path d="m5 12.5 4.5 4.5L19 7.5" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          Your payment was successful!
        </h2>
        <p>
          Your enrolment for the certification program is confirmed. You can now take the certification exam for the {moduleTitle} module.
        </p>
        <a href={examUrl || "#"} target="_blank" rel="noreferrer" className={styles.btnPrimary}>
          Enrol now <ArrowRight size={18} />
        </a>
      </div>
    </section>
  );
}
