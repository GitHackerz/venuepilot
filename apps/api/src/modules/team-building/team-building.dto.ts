import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { LocaleCode } from "@prisma/client";
import { Type } from "class-transformer";
import {
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";

export class CreateTeamBuildingLeadDto {
  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  company!: string;

  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  contactName!: string;

  @ApiProperty()
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(8)
  @MaxLength(24)
  phone?: string;

  @ApiProperty({
    minimum: 1,
    maximum: 32767,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(32767)
  participantCount!: number;

  @ApiPropertyOptional({ example: "2026-10-15" })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  preferredDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1500)
  message?: string;

  @ApiProperty({ enum: LocaleCode })
  @IsEnum(LocaleCode)
  locale!: LocaleCode;
}
