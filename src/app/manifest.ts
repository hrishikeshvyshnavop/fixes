import type { MetadataRoute } from "next";
import { BRAND } from "@/lib/brand";

// Installable app ("Add to Home Screen" / desktop install) with the Fixes icon.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${BRAND.name} · Website feedback`,
    short_name: BRAND.name,
    description: BRAND.description,
    start_url: "/",
    display: "standalone",
    background_color: "#000000",
    theme_color: "#000000",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
