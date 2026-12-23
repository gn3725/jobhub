import type { Metadata } from "next";
import LevelPage, { levelMetadata } from "@/components/LevelPage";

type Props = { params: Promise<{ slug: string }> };
// Rendered on first visit, then cached for 6 hours (jobs change weekly).
export const revalidate = 21600;
export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return levelMetadata("intern", (await params).slug);
}

export default async function Page({ params }: Props) {
  return <LevelPage level="intern" slug={(await params).slug} />;
}
