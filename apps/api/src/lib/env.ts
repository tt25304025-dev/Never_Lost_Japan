import { z } from "zod";

const envSchema = z.object({
  ENVIRONMENT: z
    .enum(["development", "test", "production"])
    .default("development"),
  AUTH_MODE: z.enum(["synthetic", "supabase"]).default("synthetic"),
  CORS_ORIGINS: z.string().default("http://localhost:3000,http://localhost:5173"),
  REPORTING_TIMEZONE: z.string().default("Asia/Tokyo"),
  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(120),
  DEV_EXPOSE_CATALOGUE_METADATA: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  SUPABASE_URL: z.string().optional().default(""),
  SUPABASE_ANON_KEY: z.string().optional().default(""),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(""),
  SYNTHETIC_AUTH_SECRET: z.string().optional().default(""),
});

export type AppEnv = z.infer<typeof envSchema>;

export function parseEnv(raw: Record<string, unknown>): AppEnv {
  const parsed = envSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(`Invalid environment: ${parsed.error.message}`);
  }
  const env = parsed.data;
  if (env.ENVIRONMENT === "production" && env.AUTH_MODE === "synthetic") {
    throw new Error("AUTH_MODE=synthetic is forbidden in production");
  }
  if (
    env.ENVIRONMENT === "production" &&
    env.DEV_EXPOSE_CATALOGUE_METADATA
  ) {
    throw new Error("DEV_EXPOSE_CATALOGUE_METADATA forbidden in production");
  }
  if (env.AUTH_MODE === "supabase") {
    if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) {
      throw new Error("Supabase URL and anon key are required when AUTH_MODE=supabase");
    }
  }
  return env;
}

export type WorkerBindings = {
  ENVIRONMENT?: string;
  AUTH_MODE?: string;
  CORS_ORIGINS?: string;
  REPORTING_TIMEZONE?: string;
  RATE_LIMIT_PER_MINUTE?: string;
  DEV_EXPOSE_CATALOGUE_METADATA?: string;
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  SYNTHETIC_AUTH_SECRET?: string;
  ASSETS?: Fetcher;
};
