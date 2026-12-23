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
  MEDIA_DELIVERY_ENABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  GOOGLE_DRIVE_ACCESS_TOKEN: z.string().optional().default(""),
  GOOGLE_DRIVE_ALLOW_STATIC_TOKEN: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  GOOGLE_DRIVE_SERVICE_ACCOUNT_EMAIL: z.string().optional().default(""),
  GOOGLE_DRIVE_SERVICE_ACCOUNT_PRIVATE_KEY: z.string().optional().default(""),
  MEDIA_CAPABILITY_SECRET: z.string().optional().default(""),
  MEDIA_PILOT_RESOURCE_CODES: z.string().optional().default(""),
  MEDIA_PILOT_ACCOUNT_EMAILS: z.string().optional().default(""),
  PDF_STORAGE_PROVIDER: z.string().optional().default("local_filesystem"),
  NIC_FINGERPRINT_SECRET: z.string().optional().default(""),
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
    if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY || !env.SUPABASE_SERVICE_ROLE_KEY ||
        env.SUPABASE_ANON_KEY === env.SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error("Supabase requires its URL and separate public and server keys");
    }
    const url = new URL(env.SUPABASE_URL);
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (url.username || url.password || url.search || url.hash ||
        (url.protocol !== "https:" && !(local && url.protocol === "http:" && env.ENVIRONMENT !== "production"))) {
      throw new Error("Invalid Supabase URL");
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
  MEDIA_DELIVERY_ENABLED?: string;
  GOOGLE_DRIVE_ACCESS_TOKEN?: string;
  GOOGLE_DRIVE_ALLOW_STATIC_TOKEN?: string;
  GOOGLE_DRIVE_SERVICE_ACCOUNT_EMAIL?: string;
  GOOGLE_DRIVE_SERVICE_ACCOUNT_PRIVATE_KEY?: string;
  MEDIA_CAPABILITY_SECRET?: string;
  MEDIA_PILOT_RESOURCE_CODES?: string;
  MEDIA_PILOT_ACCOUNT_EMAILS?: string;
  PDF_STORAGE_PROVIDER?: string;
  NIC_FINGERPRINT_SECRET?: string;
  ASSETS?: Fetcher;
  API_RATE_LIMIT?: { limit(options: { key: string }): Promise<{ success: boolean }> };
};
