import { ApiPropertyOptional } from "@nestjs/swagger";
import { LocaleCode } from "@prisma/client";
import { IsEnum, IsOptional } from "class-validator";

export class LocaleQueryDto {
  @ApiPropertyOptional({ enum: LocaleCode, default: LocaleCode.fr })
  @IsOptional()
  @IsEnum(LocaleCode)
  locale: LocaleCode = LocaleCode.fr;
}
