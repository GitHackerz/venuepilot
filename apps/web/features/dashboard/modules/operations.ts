import type { PriceTier } from "@venuepilot/contracts";

export function safeNotificationActionPath(path: string | null): string | null {
  if (!path) return null;
  return path === "/dashboard" || path.startsWith("/dashboard/") || path.startsWith("/dashboard?")
    ? path
    : null;
}

export function priceVersionTiers(
  tiers: PriceTier[],
  amountForTier: (tierId: string) => string
): Array<{
  minPlayers: number;
  maxPlayers: number | null;
  unitAmount: number;
  currency: "TND";
}> {
  return tiers.map((tier) => ({
    minPlayers: tier.minPlayers,
    maxPlayers: tier.maxPlayers,
    unitAmount: Math.round(Number(amountForTier(tier.id)) * 1000),
    currency: tier.pricePerPlayer.currency,
  }));
}
