import type { RoomSummary } from "@venuepilot/contracts";

export type CatalogueFacts = {
  roomCount: number;
  minPlayers: number;
  maxPlayers: number;
  commonPartySize: number;
  durations: number[];
  partySizes: number[];
};

export function catalogueFacts(rooms: RoomSummary[]): CatalogueFacts | null {
  if (rooms.length === 0) return null;
  const minPlayers = Math.min(...rooms.map((room) => room.minPlayers));
  const maxPlayers = Math.max(...rooms.map((room) => room.maxPlayers));
  const sharedMinimum = Math.max(...rooms.map((room) => room.minPlayers));
  const sharedMaximum = Math.min(...rooms.map((room) => room.maxPlayers));
  return {
    roomCount: rooms.length,
    minPlayers,
    maxPlayers,
    commonPartySize: sharedMinimum <= sharedMaximum ? sharedMinimum : minPlayers,
    durations: [...new Set(rooms.map((room) => room.durationMinutes))].sort((a, b) => a - b),
    partySizes: Array.from(
      { length: maxPlayers - minPlayers + 1 },
      (_, index) => minPlayers + index
    ),
  };
}
