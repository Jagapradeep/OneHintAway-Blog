import Link from "next/link";
import type { PostMeta } from "@/lib/posts";
import { pad2 } from "@/lib/sections";
import { ACCOUNTS_ON } from "@/lib/site";
import { DoneTick } from "@/components/account/MarkDone";
import { cx } from "@/lib/cx";
import styles from "./PostList.module.css";

// A list of post cards: number, title, pattern and the one-line summary.
// `grid` lays the cards out in two columns on wide screens.
export function PostList({
  posts,
  showPattern = true,
  grid = false,
}: {
  posts: PostMeta[];
  showPattern?: boolean;
  grid?: boolean;
}) {
  return (
    <ul className={grid ? cx(styles.list, styles.grid) : styles.list}>
      {posts.map((p) => (
        <li key={p.slug}>
          <Link href={`/posts/${p.slug}/`} className={styles.card}>
            <span className={styles.cardNum}>{pad2(p.number)}</span>
            <span className={styles.cardText}>
              {showPattern && p.pattern !== "Roadmap" && <span className={styles.cardPattern}>{p.pattern}</span>}
              <span className={styles.cardTitle}>{p.title}</span>
              <span className={styles.cardSummary}>{p.summary}</span>
            </span>
            {ACCOUNTS_ON && <DoneTick slug={p.slug} />}
            <span className={styles.cardArrow} aria-hidden="true">
              →
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

// Small mono caps pill with a glowing dot, like the section labels on the slides.
export function Label({ children, gold = false }: { children: React.ReactNode; gold?: boolean }) {
  return <span className={gold ? "label label-gold" : "label"}>{children}</span>;
}
