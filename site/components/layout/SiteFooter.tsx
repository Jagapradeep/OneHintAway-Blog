import Link from "next/link";
import { SignupForm } from "@/components/account/SignupForm";
import { API_URL } from "@/lib/api";
import { cx } from "@/lib/cx";
import { ACCOUNTS_ON, INSTAGRAM_URL, SIGNUP_ON, YOUTUBE_URL } from "@/lib/site";
import { BrandMark } from "./BrandMark";
import { SocialIcon } from "./SocialIcon";
import styles from "./layout.module.css";

// Brand and newsletter form, the Learn links, and where to follow the page.
export function SiteFooter() {
  return (
    <div className={styles.siteFooterWrap}>
      <footer className={styles.siteFooter}>
        <div className={styles.footerBrand}>
          <Link href="/" className={styles.brand}>
            <BrandMark />
            ONE HINT AWAY
          </Link>
          <p>Learn data structures and algorithms one pattern at a time. Free, with code in four languages.</p>
          {API_URL && SIGNUP_ON && <SignupForm />}
        </div>
        <nav className={styles.footerLinks} aria-label="Footer">
          <p className={styles.footerHeading}>Learn</p>
          <Link href="/posts/start-here/">Start here</Link>
          <Link href="/patterns/">Patterns</Link>
          <Link href="/about/">About</Link>
          {ACCOUNTS_ON && <Link href="/privacy/">Privacy</Link>}
        </nav>
        <div className={cx(styles.footerLinks, styles.footerFollow)}>
          <p className={styles.footerHeading}>Follow</p>
          <div className={styles.socialRow}>
            <SocialLink href={INSTAGRAM_URL} name="instagram" label="Instagram" />
            <SocialLink href={YOUTUBE_URL} name="youtube" label="YouTube" />
            <span>@onehintaway</span>
          </div>
          <a href="mailto:hello@onehintaway.com" className={styles.socialRow} title="Email">
            <span className={styles.socialLink}>
              <SocialIcon name="email" />
            </span>
            <span>hello@onehintaway.com</span>
          </a>
        </div>
      </footer>
    </div>
  );
}

function SocialLink({ href, name, label }: { href: string; name: "instagram" | "youtube"; label: string }) {
  return (
    <a href={href} target="_blank" rel="noopener" className={styles.socialLink} aria-label={`${label}, @onehintaway`} title={label}>
      <SocialIcon name={name} />
    </a>
  );
}
