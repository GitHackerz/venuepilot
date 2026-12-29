import { z } from "zod";

export const locales = ["fr", "en", "ar"] as const;
export const localeSchema = z.enum(locales);
export type Locale = z.infer<typeof localeSchema>;

/** Public availability is intentionally bounded to keep searches operationally useful. */
export const bookingSearchHorizonDays = 180;

export const bookingStatuses = [
  "PENDING",
  "CONFIRMED",
  "DECLINED",
  "ARCHIVED",
  "CANCELLED",
  "CHECKED_IN",
  "COMPLETED",
  "NO_SHOW",
] as const;
export const bookingStatusSchema = z.enum(bookingStatuses);
export type BookingStatus = z.infer<typeof bookingStatusSchema>;

export const slotStatuses = ["OPEN", "RESERVED", "BLOCKED", "UNAVAILABLE"] as const;
export const slotStatusSchema = z.enum(slotStatuses);
export type SlotStatus = z.infer<typeof slotStatusSchema>;

export const moneySchema = z.object({
  currency: z.literal("TND"),
  amount: z.number().int().nonnegative(),
});
export type Money = z.infer<typeof moneySchema>;

export const mediaAssetSchema = z.object({
  id: z.string(),
  kind: z.enum(["IMAGE", "VIDEO"]),
  url: z.string(),
  posterUrl: z.string().optional(),
  alt: z.string(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  isFallback: z.boolean(),
});
export type MediaAsset = z.infer<typeof mediaAssetSchema>;

export const roomSummarySchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  category: z.string(),
  synopsis: z.string(),
  durationMinutes: z.number().int().positive(),
  minPlayers: z.number().int().positive(),
  maxPlayers: z.number().int().positive(),
  intensity: z.enum(["LOW", "MEDIUM", "HIGH"]).nullable(),
  successRate: z.number().min(0).max(100).nullable(),
  heroMedia: mediaAssetSchema,
  startingPrice: moneySchema.nullable(),
});
export type RoomSummary = z.infer<typeof roomSummarySchema>;
export const roomSummaryListSchema = z.array(roomSummarySchema);

export const roomDetailSchema = roomSummarySchema.extend({
  description: z.string(),
  expectations: z.array(z.string()),
  gallery: z.array(mediaAssetSchema),
  suitabilityNotes: z.array(z.string()),
  seoDescription: z.string(),
});
export type RoomDetail = z.infer<typeof roomDetailSchema>;

export const teamBuildingPolicySchema = z.object({
  minParticipants: z.number().int().min(1),
  maxParticipants: z.number().int().min(1),
});

export const venueSchema = z.object({
  id: z.string(),
  name: z.string(),
  city: z.string(),
  neighborhood: z.string(),
  countryCode: z.literal("TN"),
  timezone: z.literal("Africa/Tunis"),
  phone: z.string(),
  email: z.string().email().nullable(),
  mapUrl: z.string().url(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  streetAddress: z.string().nullable(),
  teamBuildingPolicy: teamBuildingPolicySchema,
});
export type Venue = z.infer<typeof venueSchema>;

export const priceTierSchema = z.object({
  id: z.string(),
  minPlayers: z.number().int().positive(),
  maxPlayers: z.number().int().positive().nullable(),
  pricePerPlayer: moneySchema,
  effectiveFrom: z.string(),
  effectiveTo: z.string().nullable(),
});
export type PriceTier = z.infer<typeof priceTierSchema>;

export const priceQuoteSchema = z.object({
  partySize: z.number().int().positive(),
  unitPrice: moneySchema,
  totalPrice: moneySchema,
  priceRuleId: z.string(),
});
export type PriceQuote = z.infer<typeof priceQuoteSchema>;

export const availabilitySlotSchema = z.object({
  id: z.string(),
  roomId: z.string(),
  startsAt: z.string(),
  endsAt: z.string(),
  status: z.enum(["AVAILABLE", "PENDING", "BOOKED", "BLOCKED", "UNAVAILABLE", "PHONE_ONLY"]),
  quote: priceQuoteSchema,
});
export type AvailabilitySlot = z.infer<typeof availabilitySlotSchema>;

export const availabilityRoomSchema = z.object({
  room: roomSummarySchema,
  slots: z.array(availabilitySlotSchema),
});

export const availabilityResponseSchema = z.object({
  date: z.string(),
  partySize: z.number().int().positive(),
  timezone: z.literal("Africa/Tunis"),
  rooms: z.array(availabilityRoomSchema),
});
export type AvailabilityResponse = z.infer<typeof availabilityResponseSchema>;

export const bookingContactSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().min(8).max(24),
});
export type BookingContact = z.infer<typeof bookingContactSchema>;

export const createBookingRequestSchema = z.object({
  slotId: z.string().min(1),
  partySize: z.number().int().min(1).max(20),
  locale: localeSchema,
  contact: bookingContactSchema,
  note: z.string().trim().max(500).optional(),
});
export type CreateBookingRequest = z.infer<typeof createBookingRequestSchema>;

export const bookingConfirmationSchema = z.object({
  reference: z.string(),
  status: bookingStatusSchema,
  room: roomSummarySchema,
  startsAt: z.string(),
  endsAt: z.string(),
  partySize: z.number().int().positive(),
  locale: localeSchema,
  unitPrice: moneySchema,
  totalPrice: moneySchema,
  venue: venueSchema,
  createdAt: z.string(),
});
export type BookingConfirmation = z.infer<typeof bookingConfirmationSchema>;

export const createBookingResponseSchema = z.object({
  booking: bookingConfirmationSchema,
  manageToken: z.string(),
});
export type CreateBookingResponse = z.infer<typeof createBookingResponseSchema>;

export const teamBuildingLeadRequestSchema = z.object({
  company: z.string().trim().min(2).max(160),
  contactName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().min(8).max(24).optional(),
  participantCount: z.number().int().min(1).max(32767),
  preferredDate: z.string().optional(),
  message: z.string().trim().max(1500).optional(),
  locale: localeSchema,
});
export type TeamBuildingLeadRequest = z.infer<typeof teamBuildingLeadRequestSchema>;

export const teamBuildingLeadResponseSchema = z.object({
  reference: z.string(),
  status: z.literal("RECEIVED"),
  createdAt: z.string(),
});
export type TeamBuildingLeadResponse = z.infer<typeof teamBuildingLeadResponseSchema>;

export const apiProblemSchema = z.object({
  type: z.string(),
  title: z.string(),
  status: z.number().int(),
  detail: z.string(),
  code: z.string(),
  requestId: z.string(),
  errors: z.record(z.string(), z.array(z.string())).optional(),
});
export type ApiProblem = z.infer<typeof apiProblemSchema>;

export const staffPermissionKeys = [
  "dashboard:read",
  "booking:read",
  "booking:write",
  "booking:export",
  "schedule:read",
  "schedule:write",
  "catalogue:read",
  "catalogue:write",
  "customer:read",
  "customer:write",
  "team-building:read",
  "team-building:write",
  "pricing:read",
  "pricing:write",
  "notifications:read",
  "notifications:write",
  "reports:read",
  "staff:read",
  "staff:write",
  "integrations:read",
  "audit:read",
  "settings:read",
  "settings:write",
] as const;
export const staffPermissionSchema = z.enum(staffPermissionKeys);
export type StaffPermission = z.infer<typeof staffPermissionSchema>;

export const staffRoleSchema = z.object({ key: z.string(), name: z.string() });
export const staffUserSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  email: z.string().email(),
  roles: z.array(staffRoleSchema),
  permissions: z.array(staffPermissionSchema),
});
export type StaffUser = z.infer<typeof staffUserSchema>;

export const staffSessionSchema = z.object({
  user: staffUserSchema,
  expiresAt: z.string().optional(),
});
export type StaffSession = z.infer<typeof staffSessionSchema>;

export const changePasswordResponseSchema = z.object({
  status: z.literal("password_updated"),
  reauthenticationRequired: z.literal(true),
});
export type ChangePasswordResponse = z.infer<typeof changePasswordResponseSchema>;

export const paginationSchema = z.object({
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  total: z.number().int().nonnegative(),
});
export type Paginated<T> = {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
};

export const staffNoteSchema = z.object({
  id: z.string(),
  body: z.string(),
  author: z.object({ id: z.string(), fullName: z.string() }),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type StaffNote = z.infer<typeof staffNoteSchema>;

export const staffBookingSummarySchema = z.object({
  id: z.string(),
  reference: z.string(),
  status: bookingStatusSchema,
  version: z.number().int().positive(),
  businessDate: z.string(),
  startsAt: z.string(),
  endsAt: z.string(),
  partySize: z.number().int().positive(),
  locale: localeSchema,
  sourceChannel: z.string(),
  customer: bookingContactSchema.extend({ id: z.string() }),
  room: z.object({ id: z.string(), slug: z.string(), name: z.string() }),
  totalPrice: moneySchema.nullable(),
  createdAt: z.string(),
  allowedTransitions: z.array(bookingStatusSchema),
});
export type StaffBookingSummary = z.infer<typeof staffBookingSummarySchema>;
export const staffBookingListSchema = paginationSchema.extend({
  items: z.array(staffBookingSummarySchema),
});

export const staffBookingDetailSchema = staffBookingSummarySchema.extend({
  note: z.string().nullable(),
  notes: z.array(staffNoteSchema),
  priceSnapshot: z
    .object({
      priceRuleId: z.string().nullable(),
      unitPrice: moneySchema,
      totalPrice: moneySchema,
    })
    .nullable(),
  history: z.array(
    z.object({
      id: z.string(),
      fromStatus: bookingStatusSchema.nullable(),
      toStatus: bookingStatusSchema,
      actorType: z.string(),
      actor: z.object({ id: z.string(), fullName: z.string() }).nullable(),
      reason: z.string().nullable(),
      createdAt: z.string(),
    })
  ),
  notifications: z.array(
    z.object({
      id: z.string(),
      channel: z.string(),
      template: z.string(),
      status: z.enum(["PENDING", "PROCESSING", "SENT", "FAILED"]),
      sentAt: z.string().nullable(),
      failedAt: z.string().nullable(),
      createdAt: z.string(),
    })
  ),
  updatedAt: z.string(),
});
export type StaffBookingDetail = z.infer<typeof staffBookingDetailSchema>;

export const staffTodaySessionSchema = z.object({
  id: z.string(),
  reference: z.string(),
  status: bookingStatusSchema,
  startsAt: z.string(),
  endsAt: z.string(),
  partySize: z.number().int().positive(),
  room: z.object({ id: z.string(), slug: z.string(), name: z.string() }),
});
export type StaffTodaySession = z.infer<typeof staffTodaySessionSchema>;

export const staffTodaySchema = z.object({
  date: z.string(),
  timezone: z.literal("Africa/Tunis"),
  summary: z.object({
    bookings: z.number().int().nonnegative(),
    players: z.number().int().nonnegative(),
    pending: z.number().int().nonnegative(),
    availableSlots: z.number().int().nonnegative(),
  }),
  attention: z.array(
    z.object({
      id: z.string(),
      type: z.string(),
      severity: z.enum(["INFO", "WARNING", "DANGER"]),
      title: z.string(),
      entityType: z.string(),
      entityId: z.string().nullable(),
    })
  ),
  nextBooking: staffTodaySessionSchema.nullable(),
  timeline: z.array(staffTodaySessionSchema),
});
export type StaffToday = z.infer<typeof staffTodaySchema>;

export const staffScheduleSlotSchema = z.object({
  id: z.string(),
  startsAt: z.string(),
  endsAt: z.string(),
  status: slotStatusSchema,
  blockReason: z.string().nullable(),
  version: z.number().int().positive(),
  booking: z
    .object({
      reference: z.string(),
      status: bookingStatusSchema,
      partySize: z.number().int().positive(),
    })
    .nullable(),
});
export type StaffScheduleSlot = z.infer<typeof staffScheduleSlotSchema>;

export const staffScheduleResponseSchema = z.object({
  date: z.string(),
  timezone: z.literal("Africa/Tunis"),
  rooms: z.array(
    z.object({
      room: z.object({ id: z.string(), slug: z.string(), name: z.string() }),
      slots: z.array(staffScheduleSlotSchema.extend({ bookingReference: z.string().nullable() })),
    })
  ),
});
export type StaffScheduleResponse = z.infer<typeof staffScheduleResponseSchema>;

export const staffMediaSchema = z.object({
  id: z.string(),
  kind: z.enum(["IMAGE", "VIDEO"]),
  url: z.string(),
  posterUrl: z.string().nullable(),
  alt: z.record(localeSchema, z.string()),
  width: z.number().int().positive().nullable(),
  height: z.number().int().positive().nullable(),
  mimeType: z.string().nullable(),
  fileSize: z.number().int().nonnegative().nullable(),
  managed: z.boolean(),
  sortOrder: z.number().int(),
  isHero: z.boolean(),
  version: z.number().int().positive(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type StaffMedia = z.infer<typeof staffMediaSchema>;

export const staffRoomSummarySchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  category: z.string(),
  durationMinutes: z.number().int().positive(),
  minPlayers: z.number().int().positive(),
  maxPlayers: z.number().int().positive(),
  intensity: z.enum(["LOW", "MEDIUM", "HIGH"]).nullable(),
  successRate: z.number().min(0).max(100).nullable(),
  publicationStatus: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
  displayOrder: z.number().int(),
  version: z.number().int().positive(),
  heroMedia: staffMediaSchema.nullable(),
  updatedAt: z.string(),
});
export type StaffRoomSummary = z.infer<typeof staffRoomSummarySchema>;
export const staffRoomListSchema = paginationSchema.extend({
  items: z.array(staffRoomSummarySchema),
});

export const staffRoomDetailSchema = staffRoomSummarySchema.extend({
  operationalGroupKey: z.string().nullable(),
  translations: z.array(
    z.object({
      locale: localeSchema,
      name: z.string(),
      synopsis: z.string(),
      description: z.string(),
      seoDescription: z.string(),
      expectations: z.array(z.string()),
      suitabilityNotes: z.array(z.string()),
    })
  ),
  media: z.array(staffMediaSchema),
});
export type StaffRoomDetail = z.infer<typeof staffRoomDetailSchema>;

export const staffCustomerSummarySchema = z.object({
  id: z.string(),
  fullName: z.string(),
  email: z.string(),
  phone: z.string(),
  bookingCount: z.number().int().nonnegative(),
  lastVisit: z.string().nullable(),
  upcomingBooking: staffBookingSummarySchema.nullable(),
});
export type StaffCustomerSummary = z.infer<typeof staffCustomerSummarySchema>;
export const staffCustomerListSchema = paginationSchema.extend({
  items: z.array(staffCustomerSummarySchema),
});

export const staffCustomerDetailSchema = staffCustomerSummarySchema.extend({
  upcomingBookings: z.array(staffBookingSummarySchema),
  pastBookings: z.array(staffBookingSummarySchema),
  roomsPlayed: z.array(z.object({ id: z.string(), slug: z.string(), name: z.string() })),
  notes: z.array(staffNoteSchema),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type StaffCustomerDetail = z.infer<typeof staffCustomerDetailSchema>;

export const teamBuildingLeadStatuses = [
  "NEW",
  "CONTACTED",
  "PROPOSAL",
  "CONFIRMED",
  "COMPLETED",
  "LOST",
] as const;
export const teamBuildingLeadStatusSchema = z.enum(teamBuildingLeadStatuses);

export const staffTeamBuildingLeadSchema = z.object({
  id: z.string(),
  reference: z.string(),
  company: z.string(),
  contactName: z.string(),
  email: z.string(),
  phone: z.string().nullable(),
  participantCount: z.number().int().positive(),
  preferredDate: z.string().nullable(),
  message: z.string().nullable(),
  locale: localeSchema,
  status: teamBuildingLeadStatusSchema,
  owner: z.object({ id: z.string(), fullName: z.string() }).nullable(),
  version: z.number().int().positive(),
  notes: z.array(staffNoteSchema),
  history: z.array(
    z.object({
      id: z.string(),
      fromStatus: teamBuildingLeadStatusSchema.nullable(),
      toStatus: teamBuildingLeadStatusSchema,
      actorName: z.string(),
      occurredAt: z.string(),
    })
  ),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type StaffTeamBuildingLead = z.infer<typeof staffTeamBuildingLeadSchema>;
export const staffTeamBuildingLeadListSchema = paginationSchema.extend({
  items: z.array(staffTeamBuildingLeadSchema),
});

export const staffNotificationTypes = [
  "NEW_BOOKING",
  "BOOKING_STATUS",
  "SESSION_REMINDER",
  "ROOM_ALERT",
  "TEAM_BUILDING_LEAD",
  "INTEGRATION_FAILURE",
] as const;
export const staffNotificationTypeSchema = z.enum(staffNotificationTypes);

export const staffNotificationSchema = z.object({
  id: z.string(),
  type: staffNotificationTypeSchema,
  title: z.string(),
  entityType: z.string(),
  entityId: z.string().nullable(),
  actionPath: z.string().nullable(),
  readAt: z.string().nullable(),
  createdAt: z.string(),
});
export type StaffNotification = z.infer<typeof staffNotificationSchema>;
export const staffNotificationListSchema = paginationSchema.extend({
  items: z.array(staffNotificationSchema),
});

export const staffNotificationPreferenceSchema = z.object({
  type: staffNotificationTypeSchema,
  enabled: z.boolean(),
  mandatory: z.boolean(),
});
export type StaffNotificationPreference = z.infer<typeof staffNotificationPreferenceSchema>;
export const staffNotificationPreferenceListSchema = z.array(staffNotificationPreferenceSchema);

export const staffPushSubscriptionSchema = z.object({
  id: z.string(),
  endpointHost: z.string(),
  active: z.boolean(),
  userAgent: z.string().nullable(),
  lastUsedAt: z.string().nullable(),
  createdAt: z.string(),
});
export type StaffPushSubscription = z.infer<typeof staffPushSubscriptionSchema>;

export const staffPriceVersionSchema = z.object({
  effectiveFrom: z.string(),
  effectiveTo: z.string().nullable(),
  active: z.boolean(),
  tiers: z.array(priceTierSchema),
});
export type StaffPriceVersion = z.infer<typeof staffPriceVersionSchema>;

export const staffPricingSchema = z.object({
  current: staffPriceVersionSchema.nullable(),
  scheduled: z.array(staffPriceVersionSchema),
  history: z.array(staffPriceVersionSchema),
  bookingsWithSnapshots: z.number().int().nonnegative(),
});
export type StaffPricing = z.infer<typeof staffPricingSchema>;

export const staffReportSchema = z.object({
  from: z.string(),
  to: z.string(),
  timezone: z.literal("Africa/Tunis"),
  filters: z.object({ roomId: z.string().nullable() }),
  summary: z.object({
    bookings: z.number().int().nonnegative(),
    players: z.number().int().nonnegative(),
    grossBookedAmount: moneySchema,
    snapshotsMissing: z.number().int().nonnegative(),
    scheduledSlots: z.number().int().nonnegative(),
    occupiedSlots: z.number().int().nonnegative(),
    occupancyRate: z.number().min(0).max(100).nullable(),
  }),
  byStatus: z.array(z.object({ status: bookingStatusSchema, bookings: z.number().int() })),
  byRoom: z.array(
    z.object({
      room: z.object({ id: z.string(), slug: z.string(), name: z.string() }),
      bookings: z.number().int().nonnegative(),
      players: z.number().int().nonnegative(),
      grossBookedAmount: moneySchema,
    })
  ),
  byDay: z.array(
    z.object({
      date: z.string(),
      bookings: z.number().int().nonnegative(),
      players: z.number().int().nonnegative(),
    })
  ),
  teamBuilding: z.array(
    z.object({ status: teamBuildingLeadStatusSchema, leads: z.number().int().nonnegative() })
  ),
});
export type StaffReport = z.infer<typeof staffReportSchema>;

export const staffAccessUserSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  email: z.string().email(),
  active: z.boolean(),
  mfaEnabled: z.boolean(),
  version: z.number().int().positive(),
  roles: z.array(staffRoleSchema),
  lastActivityAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type StaffAccessUser = z.infer<typeof staffAccessUserSchema>;
export const staffAccessUserListSchema = paginationSchema.extend({
  items: z.array(staffAccessUserSchema),
});

export const staffRoleDetailSchema = staffRoleSchema.extend({
  permissions: z.array(staffPermissionSchema),
});
export type StaffRoleDetail = z.infer<typeof staffRoleDetailSchema>;
export const staffRoleDetailListSchema = z.array(staffRoleDetailSchema);

export const integrationStatusSchema = z.object({
  key: z.enum(["EMAIL", "GOOGLE_CALENDAR", "WHATSAPP", "KONNECT", "WEB_PUSH"]),
  label: z.string(),
  supported: z.boolean(),
  configured: z.boolean(),
  healthy: z.boolean().nullable(),
  lastEventAt: z.string().nullable(),
  detail: z.string(),
});
export type IntegrationStatus = z.infer<typeof integrationStatusSchema>;
export const integrationStatusListSchema = z.array(integrationStatusSchema);

export const staffAuditEventSchema = z.object({
  id: z.string(),
  actorType: z.string(),
  actor: z.object({ id: z.string(), fullName: z.string() }).nullable(),
  action: z.string(),
  targetType: z.string(),
  targetId: z.string().nullable(),
  changeSummary: z.record(z.string(), z.unknown()),
  requestId: z.string().nullable(),
  createdAt: z.string(),
});
export type StaffAuditEvent = z.infer<typeof staffAuditEventSchema>;
export const staffAuditEventListSchema = paginationSchema.extend({
  items: z.array(staffAuditEventSchema),
});

export const staffVenueSettingsSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  countryCode: z.string(),
  city: z.string(),
  neighborhood: z.string(),
  streetAddress: z.string().nullable(),
  timezone: z.string(),
  phone: z.string(),
  email: z.string().nullable(),
  mapUrl: z.string(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  teamBuildingMinParticipants: z.number().int().min(1),
  teamBuildingMaxParticipants: z.number().int().min(1),
  version: z.number().int().positive(),
  updatedAt: z.string(),
});
export type StaffVenueSettings = z.infer<typeof staffVenueSettingsSchema>;
