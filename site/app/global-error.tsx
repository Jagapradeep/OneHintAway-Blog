"use client";

import Link from "next/link";

// Last resort: the root layout itself failed in the browser, so none of the site's styles or
// header are available. Plain markup, readable in both themes.
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", padding: "48px 24px", maxWidth: 640, margin: "0 auto" }}>
        <h1>Something went wrong.</h1>
        <p>Reload the page, or go to the home page.</p>
        <p>
          <button type="button" onClick={reset}>
            Try again
          </button>{" "}
          <Link href="/">Home</Link>
        </p>
      </body>
    </html>
  );
}
