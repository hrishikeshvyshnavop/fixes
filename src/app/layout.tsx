import type { Metadata, Viewport } from "next";
import { BRAND } from "@/lib/brand";
import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import { themeScript } from "./theme-toggle";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

// Absolute base for social images and canonical links: APP_URL, else Vercel's production domain.
const siteUrl =
  process.env.APP_URL?.trim().replace(/\/+$/, "") ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

// Favicon, app icons and the share image come from app/icon.svg, favicon.ico, apple-icon.png,
// opengraph-image.tsx, twitter-image.tsx and manifest.ts (see src/lib/brand.ts for the mark).
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: BRAND.name,
  title: { default: `${BRAND.name} · Website feedback`, template: `%s · ${BRAND.name}` },
  description: BRAND.description,
  keywords: ["website feedback", "visual feedback", "design review", "QA", "bug reporting", "comments on website"],
  openGraph: {
    type: "website",
    siteName: BRAND.name,
    title: `${BRAND.name} · ${BRAND.tagline}`,
    description: BRAND.description,
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: `${BRAND.name} · ${BRAND.tagline}`,
    description: BRAND.description,
  },
  appleWebApp: { title: BRAND.name, statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // Dark by default; the inline script sets the final class before paint, so React ignores the diff.
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className={`${geistSans.variable} ${geistMono.variable} font-sans antialiased`}>
        {children}
        {/* Feedback on Fixes itself, via the "Fixes" project (its Allowed origins must list the production domain).
            Always this server's own widget build, so it follows whatever domain the app is served from.
            Preview deployments are skipped: their URLs aren't in the allowed list. */}
        {(process.env.VERCEL_ENV === "production" || process.env.NODE_ENV === "development") && (
          <Script
            src="/widget.js"
            data-key="pk_2YnBCfcU0LTkrXen"
            strategy="afterInteractive"
          />
        )}
      </body>
    </html>
  );
}
