import type { Metadata } from "next";
import LevelPage, { levelMetadata } from "@/components/LevelPage";

// Rendered on first visit, then cached for 6 hours (jobs change weekly).
export const revalidate = 21600;

export async function generateMetadata(): Promise<Metadata> {
  return levelMetadata("intern");
}

export default function Page() {
  return <LevelPage level="intern" />;
}
