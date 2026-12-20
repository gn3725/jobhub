import type { Metadata } from "next";
import Landing, { landingMetadata, resolveFacet } from "@/components/Landing";

type Props = { params: Promise<{ country: string; city: string }> };
// Landing pages re-render every 6 hours (jobs change weekly); thousands of them re-rendering hourly loaded the database.
export const revalidate = 21600;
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
