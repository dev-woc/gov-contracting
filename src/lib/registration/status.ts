export const REGISTRATION_STATUSES = [
  "not_started",
  "login_gov_pending",
  "cage_pending",
  "active",
] as const;

export type RegistrationStatus = (typeof REGISTRATION_STATUSES)[number];

export const STATUS_LABELS: Record<RegistrationStatus, string> = {
  not_started: "Not Started",
  login_gov_pending: "Login.gov pending",
  cage_pending: "CAGE pending",
  active: "Active",
};

export function isRegistrationStatus(value: unknown): value is RegistrationStatus {
  return (
    typeof value === "string" &&
    (REGISTRATION_STATUSES as readonly string[]).includes(value)
  );
}

export type StatusEvent = {
  id: number;
  status: RegistrationStatus;
  changedBy: string;
  note: string;
  changedAt: Date;
};
