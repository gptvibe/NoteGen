import { z } from "zod";

const serverEnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  DATABASE_URL: z.string().min(1).optional(),
  REDIS_URL: z.string().min(1).default("redis://localhost:6379"),
  WORKER_CONCURRENCY: z.coerce.number().int().positive().default(5),
  S3_ENDPOINT: z.string().url().optional(),
  S3_REGION: z.string().min(1).default("us-east-1"),
  S3_BUCKET: z.string().min(1).optional(),
  S3_ACCESS_KEY_ID: z.string().min(1).optional(),
  S3_SECRET_ACCESS_KEY: z.string().min(1).optional(),
  AI_PROVIDER_KIND: z
    .enum(["demo", "openai-responses", "openai-compatible"])
    .default("demo"),
  AI_API_KEY: z.string().min(1).optional(),
  AI_BASE_URL: z.string().url().optional(),
  AI_MODEL: z.string().min(1).default("gpt-5.4-mini"),
  AUTH_ALLOW_SCAFFOLD_LOGIN: z.coerce.boolean().default(true),
  AUTH_SESSION_COOKIE_NAME: z.string().min(1).default("notegen_session"),
  AUTH_SCAFFOLD_EMAIL: z.string().email().default("demo@notegen.local"),
  AUTH_SCAFFOLD_PASSWORD: z.string().min(8).default("notegen-demo"),
  BILLING_ADAPTER: z
    .enum(["billing-none", "billing-stripe"])
    .default("billing-none"),
  STRIPE_SECRET_KEY: z.string().min(1).optional(),
  STRIPE_WEBHOOK_SECRET: z.string().min(1).optional(),
  STRIPE_PRICE_STUDENT: z.string().min(1).optional(),
  STRIPE_PRICE_STUDENT_PRO: z.string().min(1).optional(),
  STRIPE_PRICE_TEACHER: z.string().min(1).optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedEnv: ServerEnv | null = null;

export function getServerEnv(): ServerEnv {
  if (cachedEnv) {
    return cachedEnv;
  }

  cachedEnv = serverEnvSchema.parse(process.env);
  return cachedEnv;
}
