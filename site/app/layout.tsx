import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Geist_Mono, Manrope, Sora } from "next/font/google";
import { BackButton } from "@/components/BackButton";
import { BrandMark } from "@/components/BrandMark";
import { NavLinks } from "@/components/NavLinks";
import { ThemeToggle } from "@/components/ThemeToggle";
import { SearchBox } from "@/components/SearchBox";
import { AccountMenu } from "@/components/AccountMenu";
import { ScrollReset } from "@/components/ScrollReset";
import { API_URL } from "@/lib/api";
import { getAllPosts } from "@/lib/posts";
import { SocialIcon } from "@/components/SocialIcon";
import { SignupForm } from "@/components/SignupForm";
import { ACCOUNT_SCRIPT, ACCOUNTS_ON, INSTAGRAM_URL, SIGNUP_ON, SITE_URL, UMAMI_URL, UMAMI_WEBSITE_ID, YOUTUBE_URL } from "@/lib/site";
import { themeScript } from "@/lib/theme";
import "./globals.css";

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
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <div className="site-header-wrap">
          <header className={ACCOUNTS_ON ? "site-header has-search has-acct" : API_URL ? "site-header has-search" : "site-header"}>
            <Link href="/" className="brand" aria-label="One Hint Away, home">
              <BrandMark />
              ONE HINT AWAY
            </Link>
            <NavLinks />
            {API_URL && <SearchBox />}
            {ACCOUNTS_ON && <AccountMenu total={getAllPosts().length} />}
            <ThemeToggle />
          </header>
        </div>
        <main className="site-main" id="main" tabIndex={-1}>
          <ScrollReset />
          <BackButton />
          {children}
        </main>
        <div className="site-footer-wrap">
          <footer className="site-footer">
            <div className="footer-brand">
              <Link href="/" className="brand">
                <BrandMark />
                ONE HINT AWAY
              </Link>
              <p>Learn data structures and algorithms one pattern at a time. Free, with code in four languages.</p>
              {API_URL && SIGNUP_ON && <SignupForm />}
            </div>
            <nav className="footer-links" aria-label="Footer">
              <p className="footer-heading">Learn</p>
              <Link href="/posts/start-here/">Start here</Link>
              <Link href="/patterns/">Patterns</Link>
              <Link href="/about/">About</Link>
              {ACCOUNTS_ON && <Link href="/privacy/">Privacy</Link>}
            </nav>
            <div className="footer-links footer-follow">
              <p className="footer-heading">Follow</p>
              <div className="social-row">
                <a href={INSTAGRAM_URL} target="_blank" rel="noopener" className="social-link" aria-label="Instagram, @onehintaway" title="Instagram">
                  <SocialIcon name="instagram" />
                </a>
                <a href={YOUTUBE_URL} target="_blank" rel="noopener" className="social-link" aria-label="YouTube, @onehintaway" title="YouTube">
                  <SocialIcon name="youtube" />
                </a>
                <span>@onehintaway</span>
              </div>
              <a href="mailto:hello@onehintaway.com" className="social-row" title="Email">
                <span className="social-link">
                  <SocialIcon name="email" />
                </span>
                <span>hello@onehintaway.com</span>
              </a>
            </div>
          </footer>
        </div>
      </body>
    </html>
  );
}
