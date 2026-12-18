import type { Metadata } from "next";
import Landing, { landingMetadata, resolveFacet } from "@/components/Landing";

// /jobs/role/engineering/in/india and /jobs/role/engineering/in/india/bengaluru
type Props = { params: Promise<{ role: string; where: string[] }> };
// Landing pages re-render every 6 hours (jobs change weekly); thousands of them re-rendering hourly loaded the database.
export const revalidate = 21600;
// Rendered on first visit, then cached for an hour.
export async function generateStaticParams() {
  return [];
}

async function facet(params: Props["params"]) {
  const { role, where } = await params;
  if (where.length > 2) return undefined;
  return resolveFacet({ role, country: where[0], city: where[1] });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return landingMetadata(await facet(params));
}

export default async function RoleInPage({ params }: Props) {
  return <Landing facet={await facet(params)} />;
}
