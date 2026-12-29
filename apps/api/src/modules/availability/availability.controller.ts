import { Controller, Get, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { AvailabilityQueryDto } from "./availability.dto";
import { AvailabilityService } from "./availability.service";

@ApiTags("public availability")
@Controller("public/availability")
export class AvailabilityController {
  constructor(private readonly availabilityService: AvailabilityService) {}

  @Get()
  @ApiOperation({ summary: "Find authoritative open slots for a date and group size" })
  search(@Query() query: AvailabilityQueryDto) {
    return this.availabilityService.search(query.date, query.partySize, query.locale);
  }
}
