import { z } from "zod";

const booleanFromString = z
  .enum(["true", "false"])
  .default("false")
  .transform((value) => value === "true");

const localBookingSecret = "local-development-secret-change-me";
const localAuthSecret = "local-authentication-secret-change-me";

const environmentSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    DATABASE_URL: z.string().min(1),
    PUBLIC_WEB_ORIGINS: z
      .string()
      .default(
        "http://localhost:3000,http://127.0.0.1:3000,http://localhost:3001,http://127.0.0.1:3001"
      ),
    SESSION_COOKIE_NAME: z.string().min(1).default("venuepilot_session"),
    SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(168).default(12),
    BOOKING_TOKEN_SECRET: z.string().min(32).default(localBookingSecret),
    AUTH_TOKEN_SECRET: z.string().min(32).default(localAuthSecret),
    TRUST_PROXY: booleanFromString,
    OUTBOX_WORKER_ENABLED: booleanFromString,
    OUTBOX_POLL_INTERVAL_MS: z.coerce.number().int().min(500).max(60_000).default(5_000),
    LOCAL_STAFF_CREDENTIAL_DELIVERY_ENABLED: booleanFromString,
    LOCAL_STAFF_CREDENTIAL_DELIVERY_DIR: z.string().min(1).optional(),
    LOCAL_STAFF_CREDENTIAL_WEB_URL: z.string().url().optional(),
    MEDIA_STORAGE_ROOT: z.string().min(1).default("./var/media"),
    MEDIA_MAX_BYTES: z.coerce
      .number()
      .int()
      .min(1_024)
      .max(25 * 1024 * 1024)
      .default(25 * 1024 * 1024),
  })
  .superRefine((environment, context) => {
    if (environment.LOCAL_STAFF_CREDENTIAL_DELIVERY_ENABLED) {
      if (!environment.LOCAL_STAFF_CREDENTIAL_DELIVERY_DIR) {
        context.addIssue({
          code: "custom",
          path: ["LOCAL_STAFF_CREDENTIAL_DELIVERY_DIR"],
          message: "A local staff credential delivery directory is required when enabled.",
        });
      }
      if (!environment.LOCAL_STAFF_CREDENTIAL_WEB_URL) {
        context.addIssue({
          code: "custom",
          path: ["LOCAL_STAFF_CREDENTIAL_WEB_URL"],
          message: "A staff web URL is required when local credential delivery is enabled.",
        });
      }
    }

    if (environment.NODE_ENV !== "production") return;

    if (environment.BOOKING_TOKEN_SECRET === localBookingSecret) {
      context.addIssue({
        code: "custom",
        path: ["BOOKING_TOKEN_SECRET"],
        message: "A unique booking token secret is required in production.",
      });
    }
    if (environment.AUTH_TOKEN_SECRET === localAuthSecret) {
      context.addIssue({
        code: "custom",
        path: ["AUTH_TOKEN_SECRET"],
        message: "A unique authentication token secret is required in production.",
      });
    }
    if (environment.OUTBOX_WORKER_ENABLED) {
      context.addIssue({
        code: "custom",
        path: ["OUTBOX_WORKER_ENABLED"],
        message:
          "The local notification sink cannot be enabled in production; configure a real provider first.",
      });
    }
    if (environment.LOCAL_STAFF_CREDENTIAL_DELIVERY_ENABLED) {
      context.addIssue({
        code: "custom",
        path: ["LOCAL_STAFF_CREDENTIAL_DELIVERY_ENABLED"],
        message: "Local staff credential delivery cannot be enabled in production.",
      });
    }
  });

export type Environment = z.infer<typeof environmentSchema>;

export function validateEnvironment(input: Record<string, unknown>): Environment {
  return environmentSchema.parse(input);
}

export function parseOrigins(value: string): string[] {
  return value
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}
