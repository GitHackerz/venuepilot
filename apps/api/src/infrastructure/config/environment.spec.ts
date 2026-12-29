import { describe, expect, it } from "vitest";
import { validateEnvironment } from "./environment";

describe("environment validation", () => {
  it("allows safe local defaults outside production", () => {
    expect(
      validateEnvironment({
        NODE_ENV: "test",
        DATABASE_URL: "postgresql://example.invalid/test",
      }).PORT
    ).toBe(4000);
  });

  it("requires an explicit mailbox and web URL when local credential delivery is enabled", () => {
    expect(() =>
      validateEnvironment({
        NODE_ENV: "test",
        DATABASE_URL: "postgresql://example.invalid/test",
        LOCAL_STAFF_CREDENTIAL_DELIVERY_ENABLED: "true",
      })
    ).toThrow("A local staff credential delivery directory is required when enabled");
  });

  it("accepts an explicit development-only local credential delivery configuration", () => {
    const environment = validateEnvironment({
      NODE_ENV: "development",
      DATABASE_URL: "postgresql://example.invalid/test",
      LOCAL_STAFF_CREDENTIAL_DELIVERY_ENABLED: "true",
      LOCAL_STAFF_CREDENTIAL_DELIVERY_DIR: "/tmp/venuepilot-credentials",
      LOCAL_STAFF_CREDENTIAL_WEB_URL: "http://localhost:3000",
    });

    expect(environment.LOCAL_STAFF_CREDENTIAL_DELIVERY_ENABLED).toBe(true);
    expect(environment.LOCAL_STAFF_CREDENTIAL_DELIVERY_DIR).toBe("/tmp/venuepilot-credentials");
  });

  it("rejects development secrets in production", () => {
    expect(() =>
      validateEnvironment({
        NODE_ENV: "production",
        DATABASE_URL: "postgresql://example.invalid/test",
      })
    ).toThrow("A unique booking token secret is required in production.");
  });

  it("refuses to mark local notification deliveries sent in production", () => {
    expect(() =>
      validateEnvironment({
        NODE_ENV: "production",
        DATABASE_URL: "postgresql://example.invalid/test",
        BOOKING_TOKEN_SECRET: "production-booking-secret-at-least-32-characters",
        AUTH_TOKEN_SECRET: "production-auth-secret-at-least-32-characters",
        OUTBOX_WORKER_ENABLED: "true",
      })
    ).toThrow("The local notification sink cannot be enabled in production");
  });

  it("refuses to write staff credential links locally in production", () => {
    expect(() =>
      validateEnvironment({
        NODE_ENV: "production",
        DATABASE_URL: "postgresql://example.invalid/test",
        BOOKING_TOKEN_SECRET: "production-booking-secret-at-least-32-characters",
        AUTH_TOKEN_SECRET: "production-auth-secret-at-least-32-characters",
        LOCAL_STAFF_CREDENTIAL_DELIVERY_ENABLED: "true",
      })
    ).toThrow("Local staff credential delivery cannot be enabled in production");
  });
});
