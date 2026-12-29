import { Controller, Get, Param, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { LocaleQueryDto } from "../../common/dto/locale-query.dto";
import { CatalogService } from "./catalog.service";

@ApiTags("public catalogue")
@Controller("public")
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get("venue")
  @ApiOperation({ summary: "Get public venue information" })
  venue() {
    return this.catalogService.venue();
  }

  @Get("rooms")
  @ApiOperation({ summary: "List published rooms" })
  list(@Query() query: LocaleQueryDto) {
    return this.catalogService.list(query.locale);
  }

  @Get("rooms/:slug")
  @ApiOperation({ summary: "Get a published room by slug" })
  bySlug(@Param("slug") slug: string, @Query() query: LocaleQueryDto) {
    return this.catalogService.bySlug(slug, query.locale);
  }
}
