import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { SYSTEM_LOG_LEVEL, type SystemLogLevel } from '../types/system-log.types';

export class FindSystemLogsDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsIn(Object.values(SYSTEM_LOG_LEVEL))
  level?: SystemLogLevel;

  @IsOptional()
  @IsString()
  service?: string;

  @IsOptional()
  @IsString()
  since?: string;
}
