import { getRegistrationSummary, type RegistrationSummary } from "@/lib/dashboard/queries";
import RegistrationStatusWidget from "@/components/RegistrationStatusWidget";

export const dynamic = "force-dynamic";

export default async function RegistrationPage() {
  let summary: RegistrationSummary | null = null;

  try {
    summary = await getRegistrationSummary();
  } catch (error) {
    console.error(error);
  }

  if (summary === null) {
    return (
      <main>
        <h1>Registration status</h1>
        <p>Could not load data from the database.</p>
      </main>
    );
  }

  return (
    <main>
      <h1>Registration status</h1>
      <RegistrationStatusWidget status={summary.current} />

      <h2>History</h2>
      {summary.history.length === 0 ? (
        <p>No history recorded.</p>
      ) : (
        <ul>
          {summary.history.map((event) => (
            <li key={event.id}>
              <RegistrationStatusWidget status={event} />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
