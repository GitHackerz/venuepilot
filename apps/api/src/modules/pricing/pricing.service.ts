import { Injectable, UnprocessableEntityException } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import type { PriceQuote, PriceTier } from "@venuepilot/contracts";
import { PrismaService } from "../../infrastructure/prisma/prisma.service";

@Injectable()
export class PricingService {
  constructor(private readonly prisma: PrismaService) {}

  async list(): Promise<PriceTier[]> {
    const rules = await this.prisma.priceRule.findMany({
      where: { active: true },
      orderBy: { minPlayers: "asc" },
    });
    return rules.map((rule) => ({
      id: rule.id,
      minPlayers: rule.minPlayers,
      maxPlayers: rule.maxPlayers,
      pricePerPlayer: { currency: "TND", amount: rule.unitAmount },
      effectiveFrom: rule.effectiveFrom.toISOString().slice(0, 10),
      effectiveTo: rule.effectiveTo?.toISOString().slice(0, 10) ?? null,
    }));
  }

  async quote(partySize: number, onDate = new Date()): Promise<PriceQuote> {
    return this.quoteWithClient(this.prisma, partySize, onDate);
  }

  async quoteWithTransaction(
    transaction: Prisma.TransactionClient,
    partySize: number,
    onDate = new Date()
  ): Promise<PriceQuote> {
    return this.quoteWithClient(transaction, partySize, onDate);
  }

  private async quoteWithClient(
    client: Pick<Prisma.TransactionClient, "priceRule">,
    partySize: number,
    onDate: Date
  ): Promise<PriceQuote> {
    const rule = await client.priceRule.findFirst({
      where: {
        active: true,
        minPlayers: { lte: partySize },
        OR: [{ maxPlayers: null }, { maxPlayers: { gte: partySize } }],
        effectiveFrom: { lte: onDate },
        AND: [{ OR: [{ effectiveTo: null }, { effectiveTo: { gte: onDate } }] }],
      },
      orderBy: { minPlayers: "desc" },
    });

    if (!rule) {
      throw new UnprocessableEntityException({
        code: "PRICE_RULE_NOT_FOUND",
        message: "No active price rule matches this party size.",
      });
    }

    return {
      partySize,
      unitPrice: { currency: "TND", amount: rule.unitAmount },
      totalPrice: { currency: "TND", amount: rule.unitAmount * partySize },
      priceRuleId: rule.id,
    };
  }
}
