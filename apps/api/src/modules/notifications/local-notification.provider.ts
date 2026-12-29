import { createHash } from "node:crypto";
import { chmod, mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { NotificationDelivery, NotificationProvider } from "./notification-provider";

/**
 * Development/test sink. Booking deliveries remain receipt-only. When explicitly
 * enabled, staff credential links are written to a private local mailbox file;
 * nothing is sent over the network or emitted to application logs.
 */
@Injectable()
export class LocalNotificationProvider implements NotificationProvider {
  constructor(private readonly config: ConfigService) {}

  async deliver(delivery: NotificationDelivery): Promise<{ providerMessageId: string }> {
    if (delivery.kind === "STAFF_CREDENTIAL") {
      const fileKey = await this.writeStaffCredential(delivery);
      return { providerMessageId: `local-file:${fileKey}` };
    }
    return { providerMessageId: `local:${delivery.idempotencyKey}` };
  }

  private async writeStaffCredential(
    delivery: Extract<NotificationDelivery, { kind: "STAFF_CREDENTIAL" }>
  ): Promise<string> {
    const environment = this.config.get<string>("NODE_ENV") ?? "development";
    const enabled = this.config.get<boolean>("LOCAL_STAFF_CREDENTIAL_DELIVERY_ENABLED") ?? false;
    if (environment === "production" || !enabled) {
      throw new Error("local_staff_credential_delivery_disabled");
    }

    const directory = resolve(
      this.config.getOrThrow<string>("LOCAL_STAFF_CREDENTIAL_DELIVERY_DIR")
    );
    await mkdir(directory, { recursive: true, mode: 0o700 });
    await chmod(directory, 0o700);
    const fileKey = createHash("sha256").update(delivery.idempotencyKey).digest("hex");
    const file = resolve(directory, `${fileKey}.json`);
    try {
      await writeFile(
        file,
        `${JSON.stringify(
          {
            version: 1,
            kind: delivery.kind,
            purpose: delivery.purpose,
            recipient: delivery.recipient,
            template: delivery.template,
            actionUrl: delivery.actionUrl,
            expiresAt: delivery.expiresAt,
          },
          null,
          2
        )}\n`,
        { encoding: "utf8", flag: "wx", mode: 0o600 }
      );
      await chmod(file, 0o600);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
    return fileKey;
  }
}
