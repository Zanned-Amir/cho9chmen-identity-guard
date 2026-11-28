import { Type } from 'class-transformer';
import { IsArray, IsInt } from 'class-validator';

export class FileDto {
  @IsArray()
  @IsInt({ each: true })
  @Type(() => Number)
  @IsInt({ each: true, message: 'Each file_id must be a valid integer' })
  file_ids: number[];
}
