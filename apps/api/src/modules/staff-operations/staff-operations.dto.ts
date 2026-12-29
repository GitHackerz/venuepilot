import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { BookingStatus, LocaleCode, PublicationStatus, RoomIntensity } from "@prisma/client";
import { staffNotificationTypes, teamBuildingLeadStatuses } from "@venuepilot/contracts";
import { Transform, Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from "class-validator";

export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export class PaginationQueryDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ default: 25, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize = 25;
}

export class DateRangeQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Matches(DATE_PATTERN)
  dateFrom?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(DATE_PATTERN)
  dateTo?: string;
}

export class StaffBookingsQueryDto extends DateRangeQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  query?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  roomId?: string;

  @ApiPropertyOptional({ enum: BookingStatus })
  @IsOptional()
  @IsEnum(BookingStatus)
  status?: BookingStatus;

  @ApiPropertyOptional({ enum: ["WEB", "STAFF"] })
  @IsOptional()
  @IsIn(["WEB", "STAFF"])
  sourceChannel?: "WEB" | "STAFF";
}

export class CreateStaffNoteDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  body!: string;
}

export class StaffTodayQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Matches(DATE_PATTERN)
  date?: string;
}

export class StaffScheduleQueryDto {
  @ApiProperty()
  @Matches(DATE_PATTERN)
  date!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  roomId?: string;
}

export class StaffRoomsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  query?: string;

  @ApiPropertyOptional({ enum: PublicationStatus })
  @IsOptional()
  @IsEnum(PublicationStatus)
  publicationStatus?: PublicationStatus;
}

export class StaffRoomTranslationDto {
  @ApiProperty({ enum: LocaleCode })
  @IsEnum(LocaleCode)
  locale!: LocaleCode;

  @IsString()
  @MinLength(1)
  @MaxLength(160)
  name!: string;

  @IsString()
  @MaxLength(300)
  synopsis!: string;

  @IsString()
  @MaxLength(5000)
  description!: string;

  @IsString()
  @MaxLength(320)
  seoDescription!: string;

  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  expectations!: string[];

  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  suitabilityNotes!: string[];
}

export class UpdateStaffRoomContentDto {
  @ApiProperty()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  version!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  category?: string;

  @ApiPropertyOptional({ enum: RoomIntensity, nullable: true })
  @IsOptional()
  @IsEnum(RoomIntensity)
  intensity?: RoomIntensity | null;

  @ApiPropertyOptional({ minimum: 0, maximum: 100, nullable: true })
  @IsOptional()
  @Type(() => Number)
  @Min(0)
  @Max(100)
  successRate?: number | null;

  @ApiPropertyOptional({ enum: PublicationStatus })
  @IsOptional()
  @IsEnum(PublicationStatus)
  publicationStatus?: PublicationStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  displayOrder?: number;

  @ApiPropertyOptional({ type: [StaffRoomTranslationDto] })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(3)
  @ValidateNested({ each: true })
  @Type(() => StaffRoomTranslationDto)
  translations?: StaffRoomTranslationDto[];
}

export class MediaAltDto {
  @IsString()
  @MaxLength(240)
  fr!: string;

  @IsString()
  @MaxLength(240)
  en!: string;

  @IsString()
  @MaxLength(240)
  ar!: string;
}

export class CreateStaffMediaDto {
  @ApiProperty({ enum: ["IMAGE", "VIDEO"] })
  @IsIn(["IMAGE", "VIDEO"])
  kind!: "IMAGE" | "VIDEO";

  @ApiProperty()
  @IsString()
  @MaxLength(2048)
  url!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  posterUrl?: string;

  @ValidateNested()
  @Type(() => MediaAltDto)
  alt!: MediaAltDto;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  width?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  height?: number;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  mimeType?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  fileSize?: number;

  @IsOptional()
  @IsBoolean()
  isHero?: boolean;
}

export class UploadStaffMediaDto {
  @IsString()
  @MaxLength(240)
  altFr!: string;

  @IsString()
  @MaxLength(240)
  altEn!: string;

  @IsString()
  @MaxLength(240)
  altAr!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2048)
  posterUrl?: string;

  @IsOptional()
  @Transform(({ value }) => value === true || value === "true")
  @IsBoolean()
  isHero?: boolean;
}

export class UpdateStaffMediaDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  version!: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  isHero?: boolean;

  @IsOptional()
  @ValidateNested()
  @Type(() => MediaAltDto)
  alt?: MediaAltDto;
}

export class StaffCustomersQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  query?: string;
}

export class StaffTeamBuildingQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: teamBuildingLeadStatuses })
  @IsOptional()
  @IsIn(teamBuildingLeadStatuses)
  status?: (typeof teamBuildingLeadStatuses)[number];

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  ownerId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  query?: string;
}

export class UpdateStaffTeamBuildingDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  version!: number;

  @ApiPropertyOptional({ enum: teamBuildingLeadStatuses })
  @IsOptional()
  @IsIn(teamBuildingLeadStatuses)
  status?: (typeof teamBuildingLeadStatuses)[number];

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Transform(({ value }) => (value === "" ? null : value))
  @IsUUID()
  ownerId?: string | null;
}

export class PriceTierVersionDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  minPlayers!: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  maxPlayers?: number | null;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  unitAmount!: number;

  @IsIn(["TND"])
  currency!: "TND";
}

export class CreatePriceVersionDto {
  @Matches(DATE_PATTERN)
  effectiveFrom!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => PriceTierVersionDto)
  tiers!: PriceTierVersionDto[];
}

export class StaffNotificationsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @Transform(({ value }) => value === "true")
  @IsBoolean()
  unread?: boolean;

  @IsOptional()
  @IsIn(staffNotificationTypes)
  type?: (typeof staffNotificationTypes)[number];
}

export class NotificationPreferenceItemDto {
  @IsIn(staffNotificationTypes)
  type!: (typeof staffNotificationTypes)[number];

  @IsBoolean()
  enabled!: boolean;
}

export class UpdateNotificationPreferencesDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => NotificationPreferenceItemDto)
  preferences!: NotificationPreferenceItemDto[];
}

export class CreatePushSubscriptionDto {
  @IsUrl({ require_protocol: true, protocols: ["https"] })
  @MaxLength(4096)
  endpoint!: string;

  @IsString()
  @MinLength(16)
  @MaxLength(1024)
  p256dh!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(512)
  auth!: string;
}

export class ReportsQueryDto {
  @Matches(DATE_PATTERN)
  from!: string;

  @Matches(DATE_PATTERN)
  to!: string;

  @IsOptional()
  @IsUUID()
  roomId?: string;
}

export class StaffUsersQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(160)
  query?: string;

  @IsOptional()
  @Transform(({ value }) => value === "true")
  @IsBoolean()
  active?: boolean;
}

export class CreateStaffUserDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  fullName!: string;

  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(4)
  @IsString({ each: true })
  roleKeys!: string[];
}

export class UpdateStaffUserDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  version!: number;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  fullName?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(4)
  @IsString({ each: true })
  roleKeys?: string[];
}

export class AuditQueryDto extends DateRangeQueryDto {
  @IsOptional()
  @IsUUID()
  actorId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  action?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  targetType?: string;
}

export class UpdateVenueSettingsDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  version!: number;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  neighborhood?: string;

  @IsOptional()
  @Transform(({ value }) => (value === "" ? null : value))
  @IsString()
  @MaxLength(240)
  streetAddress?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(24)
  phone?: string;

  @IsOptional()
  @Transform(({ value }) => (value === "" ? null : value))
  @IsEmail()
  @MaxLength(254)
  email?: string | null;

  @IsOptional()
  @IsUrl({ require_protocol: true })
  @MaxLength(2048)
  mapUrl?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(32767)
  teamBuildingMinParticipants?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(32767)
  teamBuildingMaxParticipants?: number;
}
