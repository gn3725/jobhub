/**
 * Brand settings in one place. Change the name, domain, logo or colours here; every page,
 * icon and share image picks them up.
 */
export const BRAND = {
  /** Site name shown in page titles, notes and share images. */
  name: "UrJobHub",
  /** The header wordmark: the first part is drawn in the gradient. */
  wordmark: ["Ur", "JobHub"],
  /** The site's own domain (no https://). */
  domain: "urjobhub.com",
  /** Small line under the logo saying what the site is for. */
  slogan: "Jobs · Skills · Free resume",
  /** Short line used in the browser title on the home page. */
  tagline: "every opening, one search",
  /** The home page title in Google results and share cards: say what people search for. */
  searchTitle: "Find jobs worldwide, remote and onsite",
  /**
   * Which built-in mark to draw (see lib/logo.ts): "rise" (the u that turns into an up arrow),
   * "lens" (search lens) or "hub" (joined nodes).
   */
  mark: "rise",
  /** Optional logo image in /public that replaces the built-in mark, e.g. "/my-logo.png". */
  logo: "",
  /** The three brand gradient colours (mint, blue, indigo in the Ocean design). */
  colors: { g1: "#00C9A7", g2: "#2D7DFF", g3: "#5B3DF5" },
} as const;
