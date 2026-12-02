import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SignInPage } from "@/components/account/SignInPage";
import { ACCOUNTS_ON } from "@/lib/site";
import { cx } from "@/lib/cx";
import styles from "@/components/account/account.module.css";

export const metadata: Metadata = {
  title: "Sign in | One Hint Away",
  description: "Sign in to One Hint Away.",
  robots: { index: false, follow: false },
};

export default function SignIn() {
  if (!ACCOUNTS_ON) notFound();
  return (
    <article className={cx("prose", styles.page)}>
      <SignInPage />
    </article>
  );
}
