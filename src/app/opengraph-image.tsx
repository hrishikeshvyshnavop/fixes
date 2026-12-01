import { ImageResponse } from "next/og";
import { BRAND, LOGO_PATH, LOGO_VIEWBOX } from "@/lib/brand";

// The link preview for Fixes pages (Slack, X, LinkedIn, iMessage…): the mark, the name and the tagline on black.
export const alt = `${BRAND.name} · ${BRAND.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "#000",
          color: "#fff",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          <svg viewBox={LOGO_VIEWBOX} width={112} height={112} fill="#fff">
            <path d={LOGO_PATH} />
          </svg>
          <div style={{ fontSize: 84, fontWeight: 700, letterSpacing: -3 }}>{BRAND.name}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 60, fontWeight: 700, lineHeight: 1.08, letterSpacing: -2, maxWidth: 980 }}>{BRAND.tagline}</div>
          <div style={{ fontSize: 30, color: "#a1a1aa", maxWidth: 940, lineHeight: 1.35 }}>
            Comments, screenshots and CSS details, right on the page.
          </div>
        </div>
      </div>
    ),
    size,
  );
}
