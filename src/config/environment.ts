export function validateEnvironment(input: Record<string, unknown>) {
  const required = (name: string, minimum = 1): string => {
    const value = input[name];
    if (typeof value !== "string" || value.trim().length < minimum) {
      throw new Error(`${name} must contain at least ${minimum} characters`);
    }
    return value;
  };
  const port = (name: string, fallback: number): number => {
    const value = Number(input[name] ?? fallback);
    if (!Number.isInteger(value) || value < 1 || value > 65535) {
      throw new Error(`${name} must be an integer between 1 and 65535`);
    }
    return value;
  };
  const synchronize = input.DB_SYNCHRONIZE ?? "false";
  if (synchronize !== "true" && synchronize !== "false") {
    throw new Error("DB_SYNCHRONIZE must be true or false");
  }
  const origins = String(
    input.CORS_ORIGINS ?? "http://localhost:3000,http://127.0.0.1:3000",
  )
    .split(",")
    .map((origin) => origin.trim());
  for (const origin of origins) {
    try {
      const url = new URL(origin);
      if (
        !["http:", "https:"].includes(url.protocol) ||
        url.origin !== origin
      ) {
        throw new Error();
      }
    } catch {
      throw new Error("CORS_ORIGINS must contain comma-separated HTTP origins");
    }
  }
  return {
    ...input,
    PORT: port("PORT", 4000),
    DB_HOST: String(input.DB_HOST ?? "127.0.0.1"),
    DB_PORT: port("DB_PORT", 5432),
    DB_USERNAME: String(input.DB_USERNAME ?? "postgres"),
    DB_NAME: String(input.DB_NAME ?? "chihuahuenos"),
    DB_PASSWORD: required("DB_PASSWORD"),
    JWT_SECRET: required("JWT_SECRET", 32),
    DB_SYNCHRONIZE: synchronize === "true",
    CORS_ORIGINS: origins,
  };
}
