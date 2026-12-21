import { getSql } from "@/lib/db";
import { listDrafts, type DraftsResult } from "@/lib/dashboard/queries";
import DraftList from "@/components/DraftList";

export const dynamic = "force-dynamic";

export default async function DraftsPage() {
  let result: DraftsResult | null = null;

  try {
    const sql = getSql();
    result = await listDrafts(sql);
  } catch (error) {
    console.error(error);
  }

  return (
    <main>
      <h1>Drafts</h1>
      {result === null ? <p>Could not load data from the database.</p> : <DraftList result={result} />}
    </main>
  );
}
