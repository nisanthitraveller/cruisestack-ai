import Link from "next/link";
import styles from "./academy.module.css";

// Certification title and buttons shown under the hero subtitle on the Academy
// landing page and on every module page. "Start learning" (to the modules or chapters)
// is the main filled button; "Get certified" is the outlined one.
type Props = {
  href: string;
  secondaryHref: string;
  secondaryLabel: string;
};

export default function HeroCertification({ href, secondaryHref, secondaryLabel }: Props) {
  return (
    <>
      <span className={styles.academyCertEyebrow}>Certification program</span>
      <h2 className={styles.academyCertTitle}>Certified Cruise Expert Level 1 (CCE 1)</h2>
      <div className={styles.academyHeroActions}>
        <Link href={secondaryHref} className={styles.btnPrimary}>
          {secondaryLabel}
        </Link>
        <Link href={href} className={styles.academyHeroSecondary}>
          Get certified
        </Link>
      </div>
    </>
  );
}
