import { ogCard, OG_SIZE } from "@/lib/og";
import { BRAND } from "@/lib/brand";
export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = `${BRAND.name}: jobs from career sites and job boards worldwide`;
export default function Image() {
  return ogCard({ eyebrow: "Jobs worldwide", title: "Every opening, one search", sub: "Career sites and job boards worldwide, updated daily", chips: ["Remote", "Onsite", "Trending skills", "Free resume builder"] });
}
