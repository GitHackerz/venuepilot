import type { Prisma, Room } from "@prisma/client";
import { ACTIVE_BOOKING_STATUSES } from "./booking-policy";

export type CapacityScopeRoom = Pick<Room, "id" | "operationalGroupKey">;

export interface CapacityInterval {
  startsAt: Date;
  endsAt: Date;
}

/**
 * Serializes every runtime mutation that can change capacity for a room or one
 * of its operational siblings. Room membership is frozen business data, so
 * these rows provide a stable lock target even when a new slot does not exist.
 */
export async function lockCapacityScope(
  transaction: Prisma.TransactionClient,
  room: CapacityScopeRoom
): Promise<void> {
  if (room.operationalGroupKey) {
    await transaction.$queryRaw`
      SELECT id
      FROM rooms
      WHERE operational_group_key = ${room.operationalGroupKey}
      ORDER BY id
      FOR UPDATE
    `;
    return;
  }

  await transaction.$queryRaw`
    SELECT id
    FROM rooms
    WHERE id = ${room.id}::uuid
    FOR UPDATE
  `;
}

export async function lockSessionSlot(
  transaction: Prisma.TransactionClient,
  slotId: string
): Promise<void> {
  await transaction.$queryRaw`
    SELECT id
    FROM session_slots
    WHERE id = ${slotId}::uuid
    FOR UPDATE
  `;
}

/**
 * Protects both interval-based operational capacity and the explicit
 * blockedByBookingId ownership used for sibling slots.
 */
export async function overlapsActiveBooking(
  transaction: Prisma.TransactionClient,
  room: CapacityScopeRoom,
  intervals: readonly CapacityInterval[],
  candidateSlotIds: readonly string[] = []
): Promise<boolean> {
  const directlyOwned = candidateSlotIds.length
    ? await transaction.sessionSlot.count({
        where: {
          id: { in: [...candidateSlotIds] },
          blockedByBooking: { status: { in: [...ACTIVE_BOOKING_STATUSES] } },
        },
      })
    : 0;
  if (directlyOwned > 0) return true;
  if (intervals.length === 0) return false;

  const windowStart = new Date(Math.min(...intervals.map(({ startsAt }) => startsAt.getTime())));
  const windowEnd = new Date(Math.max(...intervals.map(({ endsAt }) => endsAt.getTime())));
  const bookedSlots = await transaction.sessionSlot.findMany({
    where: {
      startsAt: { lt: windowEnd },
      endsAt: { gt: windowStart },
      room: room.operationalGroupKey
        ? { operationalGroupKey: room.operationalGroupKey }
        : { id: room.id },
      bookings: { some: { status: { in: [...ACTIVE_BOOKING_STATUSES] } } },
    },
    select: { startsAt: true, endsAt: true },
  });

  return bookedSlots.some((bookedSlot) =>
    intervals.some(
      (interval) => interval.startsAt < bookedSlot.endsAt && interval.endsAt > bookedSlot.startsAt
    )
  );
}
