import type { MetadataRoute } from "next";

/** Lets the sales and production teams add the app to their phone home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ashop", short_name: "Ashop", start_url: "/erp", display: "standalone",
    background_color: "#faf7f0", theme_color: "#17233a",
    icons: [{ src: "/icon.png", sizes: "192x192", type: "image/png" }],
  };
}
