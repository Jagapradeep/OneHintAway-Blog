"use client";

// Shown in place of a page whose code threw in the reader's browser (the static HTML itself
// can't fail: it was built ahead of time). The header and footer stay, so the reader can move on.
import Link from "next/link";
import { useEffect } from "react";

export default function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <section className="prose">
      <h1 className="chrome">Something went wrong on this page.</h1>
      <p className="lead">Try again, or go back to the list of posts. Reloading the page usually fixes it.</p>
      <p>
        <button type="button" className="button" onClick={reset}>
          Try again
        </button>{" "}
        <Link href="/" className="button button-ghost">
          All posts
        </Link>
      </p>
    </section>
  );
}
