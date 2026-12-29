import type { MetadataRoute } from "next";
import { RANGES } from "@/content/catalog";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.SITE_URL || "https://ashopindia.com";
  return ["/website", "/about", "/products", "/process", "/contact", ...RANGES.map((r) => `/products/${r.slug}`)].map((path) => ({ url: base + path }));
}
