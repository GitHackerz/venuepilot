import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { LocaleCode } from "@prisma/client";
import { Type } from "class-transformer";
import { IsEnum, IsInt, IsOptional, Matches, Max, Min } from "class-validator";

export class AvailabilityQueryDto {
  @ApiProperty({ example: "2026-09-08" })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date!: string;

  @ApiProperty({ minimum: 2, maximum: 9 })
  @Type(() => Number)
  @IsInt()
  @Min(2)
  @Max(9)
  partySize!: number;

  @ApiPropertyOptional({ enum: LocaleCode, default: LocaleCode.fr })
  @IsOptional()
  @IsEnum(LocaleCode)
  locale: LocaleCode = LocaleCode.fr;
}
