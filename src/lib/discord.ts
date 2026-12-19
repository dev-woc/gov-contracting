const MAX_CONTENT_LENGTH = 2000;

export type DiscordPostResult = {
  posted: boolean;
  reason?: string;
};

export async function postDiscordMessage(
  content: string,
  options: { webhookUrl: string; fetchImpl?: typeof fetch },
): Promise<DiscordPostResult> {
  const { webhookUrl, fetchImpl = fetch } = options;
  const truncated = content.slice(0, MAX_CONTENT_LENGTH);

  try {
    const response = await fetchImpl(webhookUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        content: truncated,
        allowed_mentions: { parse: [] },
      }),
    });

    if (response.ok) {
      return { posted: true };
    }

    return { posted: false, reason: `http-${response.status}` };
  } catch {
    return { posted: false, reason: "network-error" };
  }
}
