import type { Metadata } from "next";
import Landing, { landingMetadata, resolveFacet } from "@/components/Landing";

type Props = { params: Promise<{ country: string; city: string }> };
export const revalidate = 3600;
// Rendered on first visit, then cached for an hour.
export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return landingMetadata(await resolveFacet(await params));
}

export default async function CityPage({ params }: Props) {
  return <Landing facet={await resolveFacet(await params)} />;
}
