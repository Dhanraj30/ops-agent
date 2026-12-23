import { z } from "zod";

/**
 * Configuration comes from environment variables only (12-factor). zod parses and validates them once at
 * startup so a missing/invalid variable fails fast with a readable message instead of a crash deep in a request.
 */
const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url(),
});

export type Config = z.infer<typeof EnvSchema>;

/**
 * Node ≥ 20.12 can read a .env file natively (`process.loadEnvFile`): no dotenv dependency. Variables already
 * present in the environment win, so CI/compose values are never overridden by a stray local file.
 */
export function loadDotEnv(path = ".env"): void {
  try {
    process.loadEnvFile(path);
  } catch {
    // no .env file: fine in CI and containers, where variables come from the environment
  }
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = EnvSchema.safeParse(env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Invalid environment:\n${issues}`);
  }
  return parsed.data;
}
