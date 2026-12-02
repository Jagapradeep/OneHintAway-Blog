import Link from "next/link";
import { AccountMenu } from "@/components/account/AccountMenu";
import { SearchBox } from "@/components/search/SearchBox";
import { API_URL } from "@/lib/api";
import { cx } from "@/lib/cx";
import { getAllPosts } from "@/lib/posts";
import { ACCOUNTS_ON } from "@/lib/site";
import { BrandMark } from "./BrandMark";
import { NavLinks } from "./NavLinks";
import { ThemeToggle } from "./ThemeToggle";
import styles from "./layout.module.css";

// The sticky header: brand, nav, then search and the account button when the API is set.
// data-site-header lets the visualizer measure the header's height (VisualizerPlayer).
export function SiteHeader() {
  return (
    <div className={styles.siteHeaderWrap} data-site-header="">
      <header className={cx(styles.siteHeader, API_URL && styles.hasSearch, ACCOUNTS_ON && styles.hasAcct)}>
        <Link href="/" className={styles.brand} aria-label="One Hint Away, home">
          <BrandMark />
          ONE HINT AWAY
        </Link>
        <NavLinks />
        {API_URL && <SearchBox />}
        {ACCOUNTS_ON && <AccountMenu total={getAllPosts().length} />}
        <ThemeToggle />
      </header>
    </div>
  );
}
