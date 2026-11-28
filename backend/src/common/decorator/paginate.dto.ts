import { IsOptional } from 'class-validator';
import { Type } from 'class-transformer';

export class PaginateDto {
  @IsOptional()
  page?: any;

  @IsOptional()
  limit?: any;

  @IsOptional()
  sortBy?: any;

  @IsOptional()
  search?: any;

  @IsOptional()
  searchBy?: any;

  @IsOptional()
  select?: any;

  @IsOptional()
  cursor?: any;

  @IsOptional()
  path?: any;

  @IsOptional()
  @Type(() => Object)
  filter?: Record<string, any>;
}
