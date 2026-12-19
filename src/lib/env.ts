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
