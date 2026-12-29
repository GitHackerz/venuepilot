import { Body, Controller, Post } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import { CreateTeamBuildingLeadDto } from "./team-building.dto";
import { TeamBuildingService } from "./team-building.service";

@ApiTags("public team building")
@Controller("public/team-building-leads")
export class TeamBuildingController {
  constructor(private readonly teamBuildingService: TeamBuildingService) {}

  @Post()
  @Throttle({ default: { limit: 4, ttl: 60_000 } })
  @ApiOperation({ summary: "Create a corporate team-building enquiry" })
  create(@Body() body: CreateTeamBuildingLeadDto) {
    return this.teamBuildingService.create(body);
  }
}
