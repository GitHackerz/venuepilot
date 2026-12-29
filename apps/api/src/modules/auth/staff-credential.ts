import { createHash, createHmac } from "node:crypto";

export type StaffCredentialPurpose = "INVITATION" | "PASSWORD_RESET";

export function createPasswordResetToken(resetId: string, secret: string): string {
  return createHmac("sha256", secret).update(`password-reset:${resetId}:v1`).digest("base64url");
}

export function hashPasswordResetToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
