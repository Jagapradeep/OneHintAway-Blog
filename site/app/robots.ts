import type { MetadataRoute } from "next";
import { SITE_URL, STAGING } from "@/lib/site";

// Written to out/robots.txt at build time (static export).
export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  // Staging is for testing only: keep every crawler out, and offer no sitemap.
  if (STAGING) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
