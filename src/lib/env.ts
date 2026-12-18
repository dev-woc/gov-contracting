export function getDatabaseUrl(
  env: Partial<Record<string, string>> = process.env,
): string {
  const value = env.DATABASE_URL;

  if (!value) {
    throw new Error("Missing required environment variable: DATABASE_URL");
  }

  if (!/^postgres(ql)?:\/\//.test(value)) {
    throw new Error(
      "Invalid environment variable DATABASE_URL: must start with postgres:// or postgresql://",
    );
  }

  return value;
}

export function getDiscordWebhookUrl(
  env: Partial<Record<string, string>> = process.env,
): string | undefined {
  const value = env.DISCORD_WEBHOOK_URL;

  if (!value) {
    return undefined;
  }

  if (!value.startsWith("https://discord.com/api/webhooks/")) {
    throw new Error(
      "Invalid environment variable DISCORD_WEBHOOK_URL: must start with https://discord.com/api/webhooks/",
    );
  }

  return value;
}
