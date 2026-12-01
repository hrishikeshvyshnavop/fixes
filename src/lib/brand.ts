// The Fixes mark: a bracket with an arrow sweeping up into its corner. One path, traced from the
// 640×640 brand artwork, so every logo, favicon and social image draws exactly the same shape.
// Plain TS (no React / server imports) so the widget bundle can import it too.

/** Square box around the mark, centred on it, with the same breathing room as the artwork. */
export const LOGO_VIEWBOX = "170 170 300 300";

/** The mark itself (fill it; it has no stroke). */
export const LOGO_PATH =
  "M198 184H462.5V448.5H404V281C370 337 286 425 178 456V395C257 362 325 305 360 242H198Z";

/** Full app icon: the white mark on a black rounded square (favicon, app tiles). */
export const APP_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640"><rect width="640" height="640" rx="144" fill="#000"/><path fill="#fff" d="${LOGO_PATH}"/></svg>`;

export const BRAND = {
  name: "Fixes",
  tagline: "Website feedback, pinned where it happens",
  description: "Collect pinned, visual feedback on any website. Comments, screenshots and CSS details land right where your team works.",
};
