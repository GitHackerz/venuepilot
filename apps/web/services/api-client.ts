import {
  type AvailabilityResponse,
  availabilityResponseSchema,
  type BookingConfirmation,
  bookingConfirmationSchema,
  type CreateBookingRequest,
  type CreateBookingResponse,
  createBookingResponseSchema,
  type Locale,
  type PriceTier,
  priceTierSchema,
  type RoomDetail,
  type RoomSummary,
  roomDetailSchema,
  roomSummarySchema,
  type TeamBuildingLeadRequest,
  type TeamBuildingLeadResponse,
  teamBuildingLeadResponseSchema,
  type Venue,
  venueSchema,
} from "@venuepilot/contracts";
import { z } from "zod";

const serverBaseUrl = process.env.API_INTERNAL_URL ?? "http://127.0.0.1:4000/v1";
const browserBaseUrl = process.env.NEXT_PUBLIC_API_URL ?? "/v1";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string
  ) {
    super(message);
  }
}

const apiErrorBodySchema = z.object({
  code: z.string().optional(),
  detail: z.string().optional(),
  message: z.string().optional(),
});

async function request<T>(path: string, schema: z.ZodType<T>, init?: RequestInit): Promise<T> {
  const baseUrl = typeof window === "undefined" ? serverBaseUrl : browserBaseUrl;
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: { Accept: "application/json", "Content-Type": "application/json", ...init?.headers },
    cache: init?.method && init.method !== "GET" ? "no-store" : "no-store",
  });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const parsed = apiErrorBodySchema.safeParse(body);
    const problem = parsed.success ? parsed.data : null;
    throw new ApiError(
      response.status,
      problem?.code ?? "API_ERROR",
      problem?.detail ?? problem?.message ?? "VenuePilot API request failed."
    );
  }
  return schema.parse(body);
}

export const api = {
  rooms(locale: Locale): Promise<RoomSummary[]> {
    return request(`/public/rooms?locale=${locale}`, z.array(roomSummarySchema));
  },
  room(slug: string, locale: Locale): Promise<RoomDetail> {
    return request(`/public/rooms/${encodeURIComponent(slug)}?locale=${locale}`, roomDetailSchema);
  },
  venue(): Promise<Venue> {
    return request("/public/venue", venueSchema);
  },
  prices(): Promise<PriceTier[]> {
    return request("/public/pricing", z.array(priceTierSchema));
  },
  availability(date: string, partySize: number, locale: Locale): Promise<AvailabilityResponse> {
    return request(
      `/public/availability?date=${date}&partySize=${partySize}&locale=${locale}`,
      availabilityResponseSchema
    );
  },
  createBooking(
    input: CreateBookingRequest,
    idempotencyKey: string
  ): Promise<CreateBookingResponse> {
    return request("/public/bookings", createBookingResponseSchema, {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body: JSON.stringify(input),
    });
  },
  booking(reference: string, token: string): Promise<BookingConfirmation> {
    return request(
      `/public/bookings/${encodeURIComponent(reference)}?token=${encodeURIComponent(token)}`,
      bookingConfirmationSchema
    );
  },
  createTeamBuildingLead(input: TeamBuildingLeadRequest): Promise<TeamBuildingLeadResponse> {
    return request("/public/team-building-leads", teamBuildingLeadResponseSchema, {
      method: "POST",
      body: JSON.stringify(input),
    });
  },
};
