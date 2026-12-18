import { postDiscordMessage, type DiscordPostResult } from "@/lib/discord";
import { getDiscordWebhookUrl } from "@/lib/env";
import { assertNoCredentials } from "@/lib/registration/sensitive";
import { isRegistrationStatus, STATUS_LABELS, type StatusEvent } from "@/lib/registration/status";
import type { RegistrationStatusStore } from "@/lib/registration/store";

export type ChangeRegistrationStatusInput = {
  status: string;
  changedBy: string;
  note: string;
};

export type Notifier = (message: string) => Promise<DiscordPostResult>;

export type ChangeRegistrationStatusResult = {
  event: StatusEvent;
  changed: boolean;
  discord: DiscordPostResult;
};

export async function changeRegistrationStatus(
  input: ChangeRegistrationStatusInput,
  { store, notify }: { store: RegistrationStatusStore; notify: Notifier },
): Promise<ChangeRegistrationStatusResult> {
  if (!isRegistrationStatus(input.status)) {
    throw new Error(`Invalid registration status: ${input.status}`);
  }

  assertNoCredentials(input.note);
  assertNoCredentials(input.changedBy);

  const current = await store.getCurrent();
  const changed = !current || current.status !== input.status;

  const event = await store.create({
    status: input.status,
    changedBy: input.changedBy,
    note: input.note,
  });

  if (!changed) {
    return { event, changed: false, discord: { posted: false, reason: "unchanged" } };
  }

  const fromLabel = current ? STATUS_LABELS[current.status] : "none";
  const toLabel = STATUS_LABELS[input.status];
  const date = event.changedAt.toISOString().slice(0, 10);
  const noteSuffix = input.note.trim() ? ` Note: ${input.note}` : "";
  const message = `SAM.gov registration status: ${fromLabel} \u2192 ${toLabel} (by ${input.changedBy}, ${date}).${noteSuffix}`;

  const discord = await notify(message);

  return { event, changed: true, discord };
}

export function defaultNotifier(): Notifier {
  return async (message: string) => {
    const webhookUrl = getDiscordWebhookUrl();

    if (!webhookUrl) {
      return { posted: false, reason: "not-configured" };
    }

    return postDiscordMessage(message, { webhookUrl });
  };
}
