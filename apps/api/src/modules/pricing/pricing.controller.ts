import { Controller, Get, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { PricingQueryDto } from "./pricing.dto";
import { PricingService } from "./pricing.service";

@ApiTags("public pricing")
@Controller("public/pricing")
export class PricingController {
  constructor(private readonly pricingService: PricingService) {}

  @Get()
  @ApiOperation({ summary: "List active price tiers or quote a group" })
  get(@Query() query: PricingQueryDto) {
    return query.partySize
      ? this.pricingService.quote(query.partySize)
      : this.pricingService.list();
  }
}
