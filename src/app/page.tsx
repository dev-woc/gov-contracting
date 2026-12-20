import Link from "next/link";
import { getSql } from "@/lib/db";
import {
  getDashboardSummary,
  getMatchedOpportunities,
} from "@/lib/dashboard/queries";

export const dynamic = "force-dynamic";

function formatMoney(amount: number | null): string {
  if (amount == null) return "—";
  return `$${amount.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

function formatDate(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default async function Home() {
  const sql = getSql();
  const [summary, opportunities] = await Promise.all([
    getDashboardSummary(sql),
    getMatchedOpportunities(sql),
  ]);

  return (
    <main style={{ maxWidth: 1100, margin: "0 auto", padding: "24px 16px", fontFamily: "system-ui, sans-serif" }}>
      <h1 style={{ marginBottom: 4 }}>gov-contracting</h1>
      <p style={{ color: "#555", marginTop: 0 }}>
        Way Of Code LLC &mdash; SAM.gov opportunity pipeline
      </p>

      <nav style={{ marginBottom: 20 }}>
        <Link href="/opportunities">Opportunities</Link>
        {" | "}
        <Link href="/drafts">Drafts</Link>
        {" | "}
        <Link href="/registration">Registration status</Link>
      </nav>

      <section style={{ display: "flex", gap: 16, flexWrap: "wrap", margin: "20px 0" }}>
        <StatCard label="Opportunities ingested" value={summary.totalOpportunities} />
        <StatCard label="Pass current filter" value={summary.totalMatched} />
        <StatCard
          label="Honestly eligible"
          value={summary.totalHonestlyEligible}
          hint="Set-aside claim WOC can actually make today (SBA/SBP only)"
        />
        <StatCard label="Fit-scored" value={summary.totalScored} />
      </section>

      <section
        style={{
          border: "1px solid #ddd",
          borderRadius: 8,
          padding: "12px 16px",
          marginBottom: 24,
          background: summary.registration?.status === "active" ? "#eafbea" : "#fff8e6",
        }}
      >
        <h2 style={{ fontSize: 16, margin: "0 0 4px" }}>SAM.gov registration</h2>
        {summary.registration ? (
          <p style={{ margin: 0 }}>
            <strong>{summary.registration.statusLabel}</strong>
            {" — "}
            {summary.registration.note || "no note"}
            <br />
            <span style={{ color: "#777", fontSize: 13 }}>
              as of {formatDate(summary.registration.changedAt)}
            </span>
          </p>
        ) : (
          <p style={{ margin: 0, color: "#777" }}>No status recorded yet.</p>
        )}
      </section>

      <p style={{ color: "#777", fontSize: 13 }}>
        Last successful ingestion: {formatDate(summary.lastIngestionAt)}. Only open
        opportunities (deadline not passed) that pass the current filter are listed below,
        sorted by fit score then deadline.
      </p>

      <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 12 }}>
        <thead>
          <tr style={{ textAlign: "left", borderBottom: "2px solid #333" }}>
            <th style={{ padding: "8px 6px" }}>Title</th>
            <th style={{ padding: "8px 6px" }}>NAICS</th>
            <th style={{ padding: "8px 6px" }}>Set-aside</th>
            <th style={{ padding: "8px 6px" }}>Award $</th>
            <th style={{ padding: "8px 6px" }}>Deadline</th>
            <th style={{ padding: "8px 6px" }}>Fit score</th>
            <th style={{ padding: "8px 6px" }}>Eligible?</th>
          </tr>
        </thead>
        <tbody>
          {opportunities.length === 0 && (
            <tr>
              <td colSpan={7} style={{ padding: 16, color: "#777" }}>
                No open opportunities currently pass the filter.
              </td>
            </tr>
          )}
          {opportunities.map((opp) => (
            <tr key={opp.noticeId} style={{ borderBottom: "1px solid #eee" }}>
              <td style={{ padding: "8px 6px" }}>
                {opp.uiLink ? (
                  <a href={opp.uiLink} target="_blank" rel="noreferrer">
                    {opp.title ?? opp.noticeId}
                  </a>
                ) : (
                  opp.title ?? opp.noticeId
                )}
              </td>
              <td style={{ padding: "8px 6px" }}>{opp.naicsCode ?? "—"}</td>
              <td style={{ padding: "8px 6px" }}>{opp.setAsideCode ?? "—"}</td>
              <td style={{ padding: "8px 6px" }}>{formatMoney(opp.awardAmount)}</td>
              <td style={{ padding: "8px 6px" }}>{formatDate(opp.responseDeadline)}</td>
              <td style={{ padding: "8px 6px" }}>
                {opp.overallScore != null ? opp.overallScore : "not scored"}
              </td>
              <td style={{ padding: "8px 6px" }}>
                {opp.honestlyEligible ? (
                  <span style={{ color: "#1a7a1a" }}>Yes</span>
                ) : (
                  <span style={{ color: "#a33" }} title="Requires a cert WOC doesn't hold">
                    No (cert)
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}

function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: number;
  hint?: string;
}) {
  return (
    <div
      style={{
        border: "1px solid #ddd",
        borderRadius: 8,
        padding: "12px 16px",
        minWidth: 140,
      }}
    >
      <div style={{ fontSize: 28, fontWeight: 700 }}>{value}</div>
      <div style={{ color: "#555", fontSize: 13 }}>{label}</div>
      {hint && <div style={{ color: "#999", fontSize: 11, marginTop: 4 }}>{hint}</div>}
    </div>
  );
}
