import { ArrayNotEmpty, IsArray, IsNumber } from 'class-validator';

export class AssignUserRolesDto {
  @IsArray()
  @ArrayNotEmpty()
  @IsNumber({}, { each: true })
  role_ids: number[];
}
