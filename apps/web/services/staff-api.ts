import {
  type AvailabilityResponse,
  availabilityResponseSchema,
  type BookingConfirmation,
  BookingStatus,
  bookingConfirmationSchema,
  type CreateBookingRequest,
  type CreateBookingResponse,
  changePasswordResponseSchema,
  createBookingResponseSchema,
  type Paginated,
  type RoomSummary,
  roomSummaryListSchema,
  type StaffBookingDetail,
  type StaffBookingSummary,
  type StaffSession,
  type StaffToday,
  staffBookingDetailSchema,
  staffBookingListSchema,
  staffNoteSchema,
  staffSessionSchema,
  staffTodaySchema,
} from "@venuepilot/contracts";
import { z } from "zod";

export type {
  Paginated,
  StaffBookingDetail,
  StaffBookingSummary,
  StaffNote,
  StaffSession,
  StaffToday,
  StaffUser,
} from "@venuepilot/contracts";

const serverBaseUrl = (process.env.API_INTERNAL_URL ?? "http://127.0.0.1:4000/v1").replace(
  /\/+$/,
  ""
);
const browserBaseUrl = (process.env.NEXT_PUBLIC_API_URL ?? "/v1").replace(/\/+$/, "");

export interface BookingFilters {
  page?: number;
  pageSize?: number;
  query?: string;
  dateFrom?: string;
  dateTo?: string;
  roomId?: string;
  status?: BookingStatus | "";
  sourceChannel?: "WEB" | "STAFF" | "";
}

export class StaffApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fieldErrors?: Record<string, string[]>
  ) {
    super(message);
    this.name = "StaffApiError";
  }
}

const problemBodySchema = z.object({
  code: z.string().optional(),
  detail: z.string().optional(),
  message: z.string().optional(),
  errors: z.record(z.string(), z.array(z.string())).optional(),
});
const statusResponseSchema = z.object({ status: z.string() });

interface RequestOptions extends RequestInit {
  broadcastAuthFailure?: boolean;
}

function baseUrl(): string {
  return typeof window === "undefined" ? serverBaseUrl : browserBaseUrl;
}

function isMutation(method: string | undefined): boolean {
  return Boolean(method && !["GET", "HEAD", "OPTIONS"].includes(method.toUpperCase()));
}

function notifyExpiredSession(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("venuepilot:staff-session-expired"));
  }
}

async function toApiError(response: Response): Promise<StaffApiError> {
  const parsed = problemBodySchema.safeParse(await response.json().catch(() => null));
  const problem = parsed.success ? parsed.data : null;
  return new StaffApiError(
    response.status,
    problem?.code ?? "API_ERROR",
    problem?.detail ?? problem?.message ?? "Le service est momentanément indisponible.",
    problem?.errors
  );
}

export async function staffRequest<T>(
  path: string,
  schema: z.ZodType<T>,
  options: RequestOptions = {}
): Promise<T> {
  const { broadcastAuthFailure = true, ...init } = options;
  const hasFormDataBody = typeof FormData !== "undefined" && init.body instanceof FormData;
  if (
    typeof window !== "undefined" &&
    typeof navigator !== "undefined" &&
    isMutation(init.method) &&
    navigator.onLine === false
  ) {
    throw new StaffApiError(
      0,
      "OFFLINE",
      "Vous êtes hors connexion. Reconnectez-vous avant de réessayer."
    );
  }

  const response = await fetch(`${baseUrl()}${path}`, {
    ...init,
    cache: "no-store",
    credentials: "include",
    headers: {
      Accept: "application/json",
      ...(init.body && !hasFormDataBody ? { "Content-Type": "application/json" } : {}),
      ...(isMutation(init.method) ? { "X-Requested-With": "XMLHttpRequest" } : {}),
      ...init.headers,
    },
  });

  if (!response.ok) {
    if (response.status === 401 && broadcastAuthFailure) notifyExpiredSession();
    throw await toApiError(response);
  }
  const body: unknown = response.status === 204 ? undefined : await response.json();
  return schema.parse(body);
}

export function bookingFiltersQuery(filters: BookingFilters): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== "") search.set(key, String(value));
  }
  const serialized = search.toString();
  return serialized ? `?${serialized}` : "";
}

export const staffApi = {
  login(email: string, password: string): Promise<StaffSession> {
    return staffRequest("/staff/auth/login", staffSessionSchema, {
      method: "POST",
      body: JSON.stringify({ email, password }),
      broadcastAuthFailure: false,
    });
  },
  session(): Promise<StaffSession> {
    return staffRequest("/staff/auth/session", staffSessionSchema, { broadcastAuthFailure: false });
  },
  logout(): Promise<{ status: string }> {
    return staffRequest("/staff/auth/logout", statusResponseSchema, {
      method: "POST",
      broadcastAuthFailure: false,
    });
  },
  requestPasswordReset(email: string): Promise<{ status: string }> {
    return staffRequest("/staff/auth/password-reset/request", statusResponseSchema, {
      method: "POST",
      body: JSON.stringify({ email }),
      broadcastAuthFailure: false,
    });
  },
  resetPassword(tokenId: string, token: string, newPassword: string): Promise<{ status: string }> {
    return staffRequest("/staff/auth/password-reset/complete", statusResponseSchema, {
      method: "POST",
      body: JSON.stringify({ tokenId, token, newPassword }),
      broadcastAuthFailure: false,
    });
  },
  async changePassword(currentPassword: string, newPassword: string) {
    return staffRequest("/staff/auth/password/change", changePasswordResponseSchema, {
      method: "POST",
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },
  today(date: string, signal?: AbortSignal): Promise<StaffToday> {
    return staffRequest(
      `/staff/dashboard/today?date=${encodeURIComponent(date)}`,
      staffTodaySchema,
      { signal }
    );
  },
  bookings(filters: BookingFilters, signal?: AbortSignal): Promise<Paginated<StaffBookingSummary>> {
    return staffRequest(`/staff/bookings${bookingFiltersQuery(filters)}`, staffBookingListSchema, {
      signal,
    });
  },
  booking(reference: string, signal?: AbortSignal): Promise<StaffBookingDetail> {
    return staffRequest(
      `/staff/bookings/${encodeURIComponent(reference)}`,
      staffBookingDetailSchema,
      { signal }
    );
  },
  createBooking(
    input: CreateBookingRequest,
    idempotencyKey: string
  ): Promise<CreateBookingResponse> {
    return staffRequest("/staff/bookings", createBookingResponseSchema, {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body: JSON.stringify(input),
    });
  },
  transitionBooking(
    reference: string,
    status: BookingStatus,
    version: number,
    reason?: string
  ): Promise<BookingConfirmation> {
    return staffRequest(
      `/staff/bookings/${encodeURIComponent(reference)}/status`,
      bookingConfirmationSchema,
      {
        method: "PATCH",
        body: JSON.stringify({ status, version, ...(reason ? { reason } : {}) }),
      }
    );
  },
  addBookingNote(reference: string, body: string) {
    return staffRequest(`/staff/bookings/${encodeURIComponent(reference)}/notes`, staffNoteSchema, {
      method: "POST",
      body: JSON.stringify({ body }),
    });
  },
  rooms(signal?: AbortSignal): Promise<RoomSummary[]> {
    return staffRequest(`/public/rooms?locale=fr`, roomSummaryListSchema, { signal });
  },
  availability(
    date: string,
    partySize: number,
    signal?: AbortSignal
  ): Promise<AvailabilityResponse> {
    const search = new URLSearchParams({ date, partySize: String(partySize), locale: "fr" });
    return staffRequest(`/public/availability?${search}`, availabilityResponseSchema, { signal });
  },
  async exportBookings(filters: BookingFilters): Promise<Blob> {
    const response = await fetch(
      `${baseUrl()}/staff/bookings/export.csv${bookingFiltersQuery(filters)}`,
      { cache: "no-store", credentials: "include", headers: { Accept: "text/csv" } }
    );
    if (!response.ok) {
      if (response.status === 401) notifyExpiredSession();
      throw await toApiError(response);
    }
    return response.blob();
  },
};
