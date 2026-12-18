import { ogCard, OG_SIZE } from "@/lib/og";
import { BRAND } from "@/lib/brand";
export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = `${BRAND.name}: find jobs worldwide, remote and onsite`;
export default function Image() {
  return ogCard({ eyebrow: "Jobs worldwide", title: "Every opening, one search", sub: "Remote and onsite jobs worldwide, updated weekly", chips: ["Remote", "Onsite", "Trending skills", "Free resume builder"] });
}
