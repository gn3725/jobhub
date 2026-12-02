/**
 * Donation links in one place. The footer and the resume page read from here.
 * To add a Razorpay or UPI link for donors in India later, paste it into `india`:
 * it then shows next to the PayPal link. Leave a link "" to hide it.
 */
export const DONATE = {
  /** PayPal payment link ($1, works worldwide). */
  paypal: "https://www.paypal.com/ncp/payment/ZYQVSEM8NQ6PQ",
  /** PayPal.me link where donors choose their own amount. */
  anyAmount: "https://paypal.me/zytrasolution",
  /** Razorpay Payment Page or UPI link for donors in India (optional). */
  india: "https://razorpay.me/@sparto",
  /** QR code image in /public for the PayPal link, so desktop visitors can pay by phone. "" hides it. */
  qr: "/donate-qr.png",
  /** Short ask shown on the button. */
  label: "Support UrJobHub",
  /** One line saying why. */
  note: "$1 keeps it free",
} as const;

/** The donation links that are filled in, with the name shown for each. */
export function donateLinks() {
  return [
    { href: DONATE.paypal, name: "PayPal" },
    { href: DONATE.anyAmount, name: "give any amount" },
    { href: DONATE.india, name: "UPI / India" },
  ].filter((l) => l.href);
}
