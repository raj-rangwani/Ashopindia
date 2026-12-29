import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.SITE_URL ||
      (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "https://ashopindia.com"),
  ),
  title: { default: "Ashop | Garment Accessories Manufacturer, Ahmedabad", template: "%s | Ashop" },
  description: "Buttons, metal IDs, labels, tags, threads and zippers for garment brands. Designed and made in Ahmedabad for over 20 years.",
  openGraph: { siteName: "Ashop", type: "website", locale: "en_IN", images: ["/images/buttons.jpg"] },
  robots: process.env.SITE_INDEXABLE === "true" ? { index: true, follow: true } : { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#17233a", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
