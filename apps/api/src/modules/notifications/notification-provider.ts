import type { StaffCredentialPurpose } from "../auth/staff-credential";

export const NOTIFICATION_PROVIDER = Symbol("NOTIFICATION_PROVIDER");

export type NotificationChannel = "CUSTOMER_EMAIL" | "STAFF_EMAIL" | "STAFF_INBOX";

interface NotificationDeliveryBase {
  idempotencyKey: string;
  channel: NotificationChannel;
  template: string;
  recipient: string | null;
}

export interface BookingNotificationDelivery extends NotificationDeliveryBase {
  kind: "BOOKING";
  bookingReference: string;
  locale: string;
}

export interface StaffCredentialNotificationDelivery extends NotificationDeliveryBase {
  kind: "STAFF_CREDENTIAL";
  channel: "STAFF_EMAIL";
  recipient: string;
  purpose: StaffCredentialPurpose;
  actionUrl: string;
  expiresAt: string;
}

export type NotificationDelivery =
  | BookingNotificationDelivery
  | StaffCredentialNotificationDelivery;

export interface NotificationProvider {
  deliver(delivery: NotificationDelivery): Promise<{ providerMessageId: string }>;
}
