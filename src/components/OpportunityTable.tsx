"use client";

import { useMemo, useState } from "react";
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

type SortKey = "title" | "awardAmount" | "postedDate" | "responseDeadline" | "overallScore";
type SortDirection = "asc" | "desc";

type SortableColumn = {
  key: SortKey;
  label: string;
};

const SORTABLE_COLUMNS: SortableColumn[] = [
  { key: "title", label: "Title" },
  { key: "awardAmount", label: "Award amount" },
  { key: "postedDate", label: "Posted" },
  { key: "responseDeadline", label: "Response deadline" },
  { key: "overallScore", label: "Score" },
];

// Deadlines are the one column where "no deadline" should sort after every
// real date, no matter which direction the user picked -- an opportunity
// with an unknown deadline isn't a more or less urgent one, it's unranked.
function isMissing(value: unknown): boolean {
  return value === null || value === undefined;
}

function toComparable(value: unknown): number {
  if (value instanceof Date) {
    return value.getTime();
  }

  if (typeof value === "string") {
    const parsed = new Date(value).getTime();
    return Number.isNaN(parsed) ? Number.POSITIVE_INFINITY : parsed;
  }

  if (typeof value === "number") {
    return value;
  }

  return Number.POSITIVE_INFINITY;
}

function compareOpportunities(
  a: DashboardOpportunity,
  b: DashboardOpportunity,
  key: SortKey,
  direction: SortDirection,
): number {
  const sign = direction === "asc" ? 1 : -1;

  if (key === "title") {
    return (a.title ?? "").localeCompare(b.title ?? "") * sign;
  }

  const aMissing = isMissing(a[key]);
  const bMissing = isMissing(b[key]);

  // Missing values always sort last, independent of direction.
  if (aMissing && bMissing) return 0;
  if (aMissing) return 1;
  if (bMissing) return -1;

  const aValue = toComparable(a[key]);
  const bValue = toComparable(b[key]);

  if (aValue === bValue) {
    return 0;
  }

  return (aValue < bValue ? -1 : 1) * sign;
}

// Default: fit score high-to-low, then soonest deadline first -- mirrors the
// SQL ORDER BY in getMatchedOpportunities so the table matches the server
// sort until a user clicks a header.
const DEFAULT_SORT_KEY: SortKey = "overallScore";
const DEFAULT_SORT_DIRECTION: SortDirection = "desc";

export default function OpportunityTable({ opportunities }: OpportunityTableProps) {
  const [sortKey, setSortKey] = useState<SortKey>(DEFAULT_SORT_KEY);
  const [sortDirection, setSortDirection] = useState<SortDirection>(DEFAULT_SORT_DIRECTION);

  const sortedOpportunities = useMemo(() => {
    const copy = [...opportunities];
    copy.sort((a, b) => compareOpportunities(a, b, sortKey, sortDirection));
    return copy;
  }, [opportunities, sortKey, sortDirection]);

  function handleSortClick(key: SortKey) {
    if (key === sortKey) {
      setSortDirection((current) => (current === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      // Deadlines and dates read most naturally soonest/oldest first;
      // score reads most naturally highest first.
      setSortDirection(key === "overallScore" ? "desc" : "asc");
    }
  }

  if (opportunities.length === 0) {
    return <p>No matching opportunities ingested yet.</p>;
  }

  return (
    <table>
      <thead>
        <tr>
          {SORTABLE_COLUMNS.slice(0, 1).map((column) => renderHeader(column))}
          <th scope="col">Solicitation #</th>
          <th scope="col">NAICS</th>
          <th scope="col">Set-aside</th>
          {SORTABLE_COLUMNS.slice(1).map((column) => renderHeader(column))}
          <th scope="col">Eligible?</th>
        </tr>
      </thead>
      <tbody>
        {sortedOpportunities.map((opportunity) => {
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

  function renderHeader(column: SortableColumn) {
    const isActive = sortKey === column.key;
    const arrow = isActive ? (sortDirection === "asc" ? " \u25B2" : " \u25BC") : "";

    return (
      <th
        scope="col"
        key={column.key}
        aria-sort={isActive ? (sortDirection === "asc" ? "ascending" : "descending") : "none"}
      >
        <button
          type="button"
          onClick={() => handleSortClick(column.key)}
          style={{
            background: "none",
            border: "none",
            cursor: "pointer",
            font: "inherit",
            fontWeight: isActive ? 700 : 400,
            padding: 0,
          }}
        >
          {column.label}
          {arrow}
        </button>
      </th>
    );
  }
}
