import { mkdtemp, readdir, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ConfigService } from "@nestjs/config";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { LocalNotificationProvider } from "./local-notification.provider";

describe("LocalNotificationProvider", () => {
  let directory: string;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), "venuepilot-credential-delivery-"));
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  it("writes an explicitly enabled staff credential link to a private local file", async () => {
    const provider = localProvider(directory);
    const actionUrl =
      "http://localhost:3001/dashboard/reinitialiser#tokenId=reset-id&token=secret-token";

    const delivery = {
      kind: "STAFF_CREDENTIAL",
      idempotencyKey: "delivery-id",
      channel: "STAFF_EMAIL",
      template: "staff.password-reset.local",
      recipient: "staff@example.test",
      purpose: "PASSWORD_RESET",
      actionUrl,
      expiresAt: "2026-09-10T15:00:00.000Z",
    } as const;
    const result = await provider.deliver(delivery);
    await provider.deliver(delivery);

    expect(result.providerMessageId).toMatch(/^local-file:[a-f0-9]{64}$/);
    expect(result.providerMessageId).not.toContain("secret-token");
    const files = await readdir(directory);
    expect(files).toHaveLength(1);
    const file = join(directory, files[0] ?? "missing");
    expect((await stat(directory)).mode & 0o777).toBe(0o700);
    expect((await stat(file)).mode & 0o777).toBe(0o600);
    expect(JSON.parse(await readFile(file, "utf8"))).toMatchObject({
      kind: "STAFF_CREDENTIAL",
      purpose: "PASSWORD_RESET",
      recipient: "staff@example.test",
      actionUrl,
    });
  });

  it("keeps booking delivery receipt-only and writes no customer data", async () => {
    const provider = localProvider(directory);

    await provider.deliver({
      kind: "BOOKING",
      idempotencyKey: "booking-delivery-id",
      channel: "CUSTOMER_EMAIL",
      template: "booking.pending.customer.fr",
      recipient: "customer@example.test",
      bookingReference: "TR-20260910-ABCD",
      locale: "fr",
    });

    expect(await readdir(directory)).toEqual([]);
  });

  it("refuses staff credential files when the explicit local switch is disabled", async () => {
    const provider = new LocalNotificationProvider(
      new ConfigService({
        NODE_ENV: "development",
        LOCAL_STAFF_CREDENTIAL_DELIVERY_ENABLED: false,
        LOCAL_STAFF_CREDENTIAL_DELIVERY_DIR: directory,
      })
    );

    await expect(
      provider.deliver({
        kind: "STAFF_CREDENTIAL",
        idempotencyKey: "delivery-id",
        channel: "STAFF_EMAIL",
        template: "staff.invitation.local",
        recipient: "staff@example.test",
        purpose: "INVITATION",
        actionUrl: "http://localhost:3001/dashboard/reinitialiser#secret",
        expiresAt: "2026-09-10T15:00:00.000Z",
      })
    ).rejects.toThrow("local_staff_credential_delivery_disabled");
    expect(await readdir(directory)).toEqual([]);
  });

  it("refuses staff credential files in production even when the switch is set", async () => {
    const provider = new LocalNotificationProvider(
      new ConfigService({
        NODE_ENV: "production",
        LOCAL_STAFF_CREDENTIAL_DELIVERY_ENABLED: true,
        LOCAL_STAFF_CREDENTIAL_DELIVERY_DIR: directory,
      })
    );

    await expect(
      provider.deliver({
        kind: "STAFF_CREDENTIAL",
        idempotencyKey: "delivery-id",
        channel: "STAFF_EMAIL",
        template: "staff.password-reset.local",
        recipient: "staff@example.test",
        purpose: "PASSWORD_RESET",
        actionUrl: "http://localhost:3001/dashboard/reinitialiser#secret",
        expiresAt: "2026-09-10T15:00:00.000Z",
      })
    ).rejects.toThrow("local_staff_credential_delivery_disabled");
    expect(await readdir(directory)).toEqual([]);
  });
});

function localProvider(directory: string): LocalNotificationProvider {
  return new LocalNotificationProvider(
    new ConfigService({
      NODE_ENV: "test",
      LOCAL_STAFF_CREDENTIAL_DELIVERY_ENABLED: true,
      LOCAL_STAFF_CREDENTIAL_DELIVERY_DIR: directory,
    })
  );
}
