import { ArrayNotEmpty, IsArray, IsInt, IsPositive } from 'class-validator';

// Same ids-array-in-body shape as ProductsController's bulk DTOs
// (BulkProductIdsDto) / CategoriesController's AssignParentBulkDto.
export class BulkUserIdsDto {
  @IsArray()
  @ArrayNotEmpty()
  @IsInt({ each: true })
  @IsPositive({ each: true })
  ids: number[];
}
