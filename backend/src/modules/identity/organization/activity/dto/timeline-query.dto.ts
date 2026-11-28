import { Transform, Type } from 'class-transformer';
import { IsArray, IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import {
  MAX_TIMELINE_LIMIT,
  ORGANIZATION_ACTIVITY_ACTION,
  type OrganizationActivityAction,
} from '../organization-activity.types';

export class TimelineQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_TIMELINE_LIMIT)
  limit?: number;

  /** `meta.next_cursor` of the previous page. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  before?: number;

  /** One or several, e.g. `?action=member_joined&action=member_left`. */
  @IsOptional()
  @Transform(({ value }) => (Array.isArray(value) ? value : [value]))
  @IsArray()
  @IsIn(Object.values(ORGANIZATION_ACTIVITY_ACTION), { each: true })
  action?: OrganizationActivityAction[];

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  actor_id?: number;
}
