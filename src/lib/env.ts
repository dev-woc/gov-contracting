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
