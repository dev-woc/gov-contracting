import { STATUS_LABELS, type StatusEvent } from "@/lib/registration/status";

export type RegistrationStatusWidgetProps = {
  status: StatusEvent | null;
};

const dateTimeFormatter = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
});

function formatDateTime(value: Date): string {
  return dateTimeFormatter.format(value);
}

export default function RegistrationStatusWidget({ status }: RegistrationStatusWidgetProps) {
  if (status === null) {
    return <p>No registration status recorded.</p>;
  }

  return (
    <div>
      <p>
        <strong>{STATUS_LABELS[status.status]}</strong>
      </p>
      <p>Changed by: {status.changedBy}</p>
      <p>Changed at: {formatDateTime(status.changedAt)}</p>
      {status.note !== "" ? <p>Note: {status.note}</p> : null}
    </div>
  );
}
