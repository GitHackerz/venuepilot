import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { BookingStatus, LocaleCode } from "@prisma/client";
import { Type } from "class-transformer";
import {
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from "class-validator";

export class BookingContactDto {
  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  fullName!: string;

  @ApiProperty()
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ApiProperty()
  @IsString()
  @MinLength(8)
  @MaxLength(24)
  phone!: string;
}

export class CreateBookingDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  slotId!: string;

  @ApiProperty({ minimum: 2, maximum: 9 })
  @Type(() => Number)
  @IsInt()
  @Min(2)
  @Max(9)
  partySize!: number;

  @ApiProperty({ enum: LocaleCode })
  @IsEnum(LocaleCode)
  locale!: LocaleCode;

  @ApiProperty({ type: BookingContactDto })
  @ValidateNested()
  @Type(() => BookingContactDto)
  contact!: BookingContactDto;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class BookingConfirmationQueryDto {
  @ApiProperty()
  @IsString()
  @MinLength(32)
  token!: string;
}

export class TransitionBookingDto {
  @ApiProperty({ enum: BookingStatus })
  @IsEnum(BookingStatus)
  status!: BookingStatus;

  @ApiProperty()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  version!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
