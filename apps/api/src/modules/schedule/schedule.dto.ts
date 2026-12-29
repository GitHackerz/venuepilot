import { ApiProperty } from "@nestjs/swagger";
import { IsBoolean, IsString, IsUUID, Matches } from "class-validator";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export class GenerateSlotsDto {
  @ApiProperty()
  @IsUUID()
  roomId!: string;

  @ApiProperty({ example: "2026-09-12" })
  @Matches(DATE_PATTERN)
  from!: string;

  @ApiProperty({ example: "2026-09-14" })
  @Matches(DATE_PATTERN)
  to!: string;

  @ApiProperty({ example: "18:00" })
  @Matches(TIME_PATTERN)
  startTime!: string;

  @ApiProperty({ example: "23:00" })
  @Matches(TIME_PATTERN)
  endTime!: string;
}

export class SetSlotAvailabilityDto {
  @ApiProperty()
  @IsBoolean()
  available!: boolean;
}

export class ScheduleDateDto {
  @ApiProperty({ example: "2026-09-12" })
  @IsString()
  @Matches(DATE_PATTERN)
  date!: string;
}

export class UpdateSlotTimeDto extends ScheduleDateDto {
  @ApiProperty({ example: "18:00" })
  @Matches(TIME_PATTERN)
  startTime!: string;

  @ApiProperty({ example: "19:30" })
  @Matches(TIME_PATTERN)
  endTime!: string;
}

export class SetDayAvailabilityDto extends ScheduleDateDto {
  @ApiProperty()
  @IsBoolean()
  available!: boolean;
}
