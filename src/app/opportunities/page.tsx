import { getSql } from "@/lib/db";
import { listScoredOpportunities, type DashboardOpportunity } from "@/lib/dashboard/queries";
import OpportunityTable from "@/components/OpportunityTable";

export const dynamic = "force-dynamic";

export default async function OpportunitiesPage() {
  let opportunities: DashboardOpportunity[] | null = null;

  try {
    const sql = getSql();
    opportunities = await listScoredOpportunities(sql);
  } catch (error) {
    console.error(error);
  }

  return (
    <main>
      <h1>Opportunities</h1>
      {opportunities === null ? (
        <p>Could not load data from the database.</p>
      ) : (
        <OpportunityTable opportunities={opportunities} />
      )}
    </main>
  );
}
