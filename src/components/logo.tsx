import { LOGO_PATH, LOGO_VIEWBOX } from "@/lib/brand";

/** The bare Fixes mark in the current text colour. */
export function LogoMark({ size = 16, className = "" }: { size?: number; className?: string }) {
  return (
    <svg viewBox={LOGO_VIEWBOX} width={size} height={size} aria-hidden="true" className={className} fill="currentColor">
      <path d={LOGO_PATH} />
    </svg>
  );
}

/** The mark on a rounded tile (inverts with the theme: black on light, white on dark). */
export function Logo({ size = 48, className = "" }: { size?: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center bg-primary text-primary-foreground shadow-sm ${className}`}
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.24) }}
    >
      <LogoMark size={Math.round(size * 0.62)} />
    </span>
  );
}
