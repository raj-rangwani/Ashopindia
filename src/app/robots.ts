import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return process.env.SITE_INDEXABLE === "true"
    ? { rules: { userAgent: "*", allow: "/", disallow: ["/erp", "/login", "/api"] }, sitemap: `${process.env.SITE_URL || "https://ashopindia.com"}/sitemap.xml` }
    : { rules: { userAgent: "*", disallow: "/" } };
}
