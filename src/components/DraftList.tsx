import type { Draft, DraftsResult } from "@/lib/dashboard/queries";

export type DraftListProps = {
  result: DraftsResult;
};

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
});

function formatDate(value: Date): string {
  return dateFormatter.format(value);
}

function DraftItem({ draft }: { draft: Draft }) {
  return (
    <li>
      {draft.noticeId} — {draft.title ?? draft.noticeId} ({formatDate(draft.createdAt)})
    </li>
  );
}

export default function DraftList({ result }: DraftListProps) {
  if (!result.available) {
    return <p>Draft generator not yet deployed (PRD milestone 6) — no drafts exist.</p>;
  }

  if (result.drafts.length === 0) {
    return <p>No drafts yet.</p>;
  }

  const pending = result.drafts.filter((draft) => draft.status === "pending_review");
  const reviewed = result.drafts.filter((draft) => draft.status === "reviewed");

  return (
    <div>
      <section>
        <h2>Pending review</h2>
        {pending.length === 0 ? (
          <p>None.</p>
        ) : (
          <ul>
            {pending.map((draft) => (
              <DraftItem key={draft.id} draft={draft} />
            ))}
          </ul>
        )}
      </section>
      <section>
        <h2>Reviewed</h2>
        {reviewed.length === 0 ? (
          <p>None.</p>
        ) : (
          <ul>
            {reviewed.map((draft) => (
              <DraftItem key={draft.id} draft={draft} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
