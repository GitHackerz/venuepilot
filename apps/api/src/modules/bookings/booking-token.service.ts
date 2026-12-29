import { createHmac, timingSafeEqual } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

@Injectable()
export class BookingTokenService {
  constructor(private readonly config: ConfigService) {}

  create(bookingId: string): string {
    return createHmac("sha256", this.config.getOrThrow<string>("BOOKING_TOKEN_SECRET"))
      .update(`booking:${bookingId}:v1`)
      .digest("base64url");
  }

  hash(token: string): string {
    return createHmac("sha256", this.config.getOrThrow<string>("BOOKING_TOKEN_SECRET"))
      .update(`stored:${token}`)
      .digest("hex");
  }

  verify(bookingId: string, token: string): boolean {
    const expected = this.create(bookingId);
    const actualBuffer = Buffer.from(token);
    const expectedBuffer = Buffer.from(expected);
    return (
      actualBuffer.length === expectedBuffer.length && timingSafeEqual(actualBuffer, expectedBuffer)
    );
  }
}
