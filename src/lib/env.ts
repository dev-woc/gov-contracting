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

export function getSamApiKey(
  env: Partial<Record<string, string>> = process.env,
): string {
  const value = env.SAM_GOV_API_KEY;

  if (!value) {
    throw new Error("Missing required environment variable: SAM_GOV_API_KEY");
  }

  return value;
}

export function getCronSecret(
  env: Partial<Record<string, string>> = process.env,
): string | undefined {
  return env.CRON_SECRET;
}

export function getSamMaxPages(
  env: Partial<Record<string, string>> = process.env,
): number {
  const value = env.SAM_GOV_MAX_PAGES;

  if (!value) {
    return 2;
  }

  const parsed = parseInt(value, 10);

  return Number.isFinite(parsed) ? parsed : 2;
}

export function getPoolLlmBaseUrl(
  env: Partial<Record<string, string>> = process.env,
): string {
  const value = env.POOL_LLM_BASE_URL;

  if (!value) {
    throw new Error(
      "Missing required environment variable: POOL_LLM_BASE_URL",
    );
  }

  if (!/^https?:\/\//.test(value)) {
    throw new Error(
      "Invalid environment variable POOL_LLM_BASE_URL: must start with http:// or https://",
    );
  }

  return value.replace(/\/+$/, "");
}

export function getPoolLlmApiKey(
  env: Partial<Record<string, string>> = process.env,
): string {
  const value = env.POOL_LLM_API_KEY;

  if (!value) {
    throw new Error(
      "Missing required environment variable: POOL_LLM_API_KEY",
    );
  }

  return value;
}

export function getPoolLlmFitModel(
  env: Partial<Record<string, string>> = process.env,
): string {
  const value = env.POOL_LLM_FIT_MODEL;

  if (!value) {
    throw new Error(
      "Missing required environment variable: POOL_LLM_FIT_MODEL",
    );
  }

  return value;
}

export function getPoolLlmDraftModel(
  env: Partial<Record<string, string>> = process.env,
): string {
  const value = env.POOL_LLM_DRAFT_MODEL;

  if (!value) {
    return getPoolLlmFitModel(env);
  }

  return value;
}

export function getQuoteDraftMinScore(
  env: Partial<Record<string, string>> = process.env,
): number {
  const value = env.QUOTE_DRAFT_MIN_SCORE;

  if (!value) {
    return 70;
  }

  const parsed = parseInt(value, 10);

  return Number.isFinite(parsed) ? parsed : 70;
}
