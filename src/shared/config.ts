import "dotenv/config";
import { z } from "zod";

const environmentSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_PATH: z.string().trim().min(1).default("./data/wallet.sqlite"),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),
  SHUTDOWN_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(10000)
    .max(20000)
    .default(10000),
});

const environmentResult = environmentSchema.safeParse(process.env);

if (!environmentResult.success) {
  throw new Error(
    `Invalid environment configuration: ${environmentResult.error.message}`,
  );
}

const config = {
  nodeEnv: environmentResult.data.NODE_ENV,
  port: environmentResult.data.PORT,
  databasePath: environmentResult.data.DATABASE_PATH,
  logLevel: environmentResult.data.LOG_LEVEL,
  shutdownTimeoutMs: environmentResult.data.SHUTDOWN_TIMEOUT_MS,
} as const;

type AppConfig = typeof config;

export type { AppConfig };

export { config };
