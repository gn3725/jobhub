/**
 * Brand settings in one place. When the new name and logo are ready, change them here
 * (and drop a logo file in /public if you have one); every page picks them up.
 */
export const BRAND = {
  /** Site name shown in the header, footer, page titles and notes. */
  name: "Jobhub",
  /** Short line used in the browser title on the home page. */
  tagline: "every opening, one search",
  /**
   * Optional logo image in /public, e.g. "/logo.svg". Leave empty to show the built-in
   * gradient mark next to the name.
   */
  logo: "",
  /** The three brand gradient colours (mint, blue, indigo in the Ocean design). */
  colors: { g1: "#00C9A7", g2: "#2D7DFF", g3: "#5B3DF5" },
} as const;
