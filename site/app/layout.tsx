// Global styles first: tokens, theme, base elements and prose. Every component's CSS Module
// comes after them, so a module rule wins over a global rule of the same specificity.
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Geist_Mono, Manrope, Sora } from "next/font/google";
import { BackButton } from "@/components/layout/BackButton";
import { ScrollReset } from "@/components/layout/ScrollReset";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import styles from "@/components/layout/layout.module.css";
import { ACCOUNT_SCRIPT, ACCOUNTS_ON, SITE_URL, STAGING, UMAMI_URL, UMAMI_WEBSITE_ID } from "@/lib/site";
import { themeScript } from "@/lib/theme";

// Same fonts as the Instagram slides (Graphite & Chrome v3.1).
// next/font downloads them at build time and serves them from this site,
// so readers' browsers never call Google.
const sora = Sora({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-title" });
const manrope = Manrope({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-body" });
const geistMono = Geist_Mono({ subsets: ["latin"], weight: ["500", "600"], variable: "--font-mono" });

const DESCRIPTION =
  "A free, beginner-friendly way to learn data structures and algorithms: one pattern at a time, with slides, dry runs, tested code in Java, Python, C++ and JavaScript, and practice problems.";

export const metadata: Metadata = {
  // Makes every relative image and link in the metadata absolute, as link previews need.
  metadataBase: new URL(SITE_URL),
  title: "One Hint Away · Learn DSA one pattern at a time",
  description: DESCRIPTION,
  // Staging only (lib/site.ts): no page of it may show up in search results.
  ...(STAGING ? { robots: { index: false, follow: false } } : {}),
  // What WhatsApp, LinkedIn, X and others show when a link is shared. Posts override
  // the image with their own cover slide.
  openGraph: {
    type: "website",
    siteName: "One Hint Away",
    title: "One Hint Away · Learn DSA one pattern at a time",
    description: DESCRIPTION,
    url: "/",
    images: [{ url: "/posts/00/slide-01.png", width: 1080, height: 1350, alt: "One Hint Away" }],
  },
  twitter: { card: "summary_large_image" },
};

// Phone browser bar colour follows the device theme.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#08090b" },
    { media: "(prefers-color-scheme: light)", color: "#f5f6f8" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // suppressHydrationWarning: the theme script and browser extensions (e.g. QuillBot's
    // data-qb-installed) add attributes to <html> before React loads. This only ignores
    // attribute differences on <html> itself, not anywhere inside the page.
    <html lang="en" className={`${sora.variable} ${manrope.variable} ${geistMono.variable}`} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {ACCOUNTS_ON && <script dangerouslySetInnerHTML={{ __html: ACCOUNT_SCRIPT }} />}
        {UMAMI_URL && UMAMI_WEBSITE_ID && (
          <script defer src={`${UMAMI_URL}/script.js`} data-website-id={UMAMI_WEBSITE_ID} />
        )}
      </head>
      <body>
        <a href="#main" className={styles.skipLink}>
          Skip to content
        </a>
        <SiteHeader />
        <main className={styles.siteMain} id="main" tabIndex={-1}>
          <ScrollReset />
          <BackButton />
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
