import type { DashboardOpportunity } from "@/lib/dashboard/queries";

export type OpportunityTableProps = {
  opportunities: DashboardOpportunity[];
};

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
});

function formatCurrency(value: number | null): string {
  return value === null ? "—" : currencyFormatter.format(value);
}

function formatDate(value: Date | string | null | undefined): string {
  if (value === null || value === undefined) {
    return "—";
  }

  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return dateFormatter.format(date);
}

function formatSubScores(opportunity: DashboardOpportunity): string | null {
  const parts: string[] = [];

  if (opportunity.deliverabilityScore !== null) {
    parts.push(`D: ${opportunity.deliverabilityScore}`);
  }

  if (opportunity.deadlineScore !== null) {
    parts.push(`L: ${opportunity.deadlineScore}`);
  }

  if (opportunity.dollarScore !== null) {
    parts.push(`$: ${opportunity.dollarScore}`);
  }

  return parts.length === 0 ? null : parts.join(" / ");
}

export default function OpportunityTable({ opportunities }: OpportunityTableProps) {
  if (opportunities.length === 0) {
    return <p>No matching opportunities ingested yet.</p>;
  }

  return (
    <table>
      <thead>
        <tr>
          <th scope="col">Title</th>
          <th scope="col">Solicitation #</th>
          <th scope="col">NAICS</th>
          <th scope="col">Set-aside</th>
          <th scope="col">Award amount</th>
          <th scope="col">Posted</th>
          <th scope="col">Response deadline</th>
          <th scope="col">Score</th>
          <th scope="col">Eligible?</th>
        </tr>
      </thead>
      <tbody>
        {opportunities.map((opportunity) => {
          const subScores = formatSubScores(opportunity);

          return (
            <tr key={opportunity.noticeId}>
              <td>
                {opportunity.uiLink !== null ? (
                  <a href={opportunity.uiLink} target="_blank" rel="noopener noreferrer">
                    {opportunity.title ?? "—"}
                  </a>
                ) : (
                  opportunity.title ?? "—"
                )}
              </td>
              <td>{opportunity.solicitationNumber ?? "—"}</td>
              <td>{opportunity.naicsCode ?? "—"}</td>
              <td>{opportunity.setAsideCode ?? "—"}</td>
              <td>{formatCurrency(opportunity.awardAmount)}</td>
              <td>{formatDate(opportunity.postedDate)}</td>
              <td>{formatDate(opportunity.responseDeadline)}</td>
              <td>
                {opportunity.overallScore === null ? (
                  "Not scored"
                ) : (
                  <>
                    {opportunity.overallScore}
                    {subScores !== null ? <div>{subScores}</div> : null}
                  </>
                )}
              </td>
              <td>
                {opportunity.honestlyEligible ? (
                  "Yes"
                ) : (
                  <span title="Requires a cert WOC doesn't hold">No (cert)</span>
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
