import { IsInt, IsOptional, Min } from 'class-validator';

export class DeleteRoleDto {
  // Only required when the role being deleted still has members — see
  // UsersService.deleteRole, which checks membership before enforcing this.
  @IsOptional()
  @IsInt()
  @Min(1)
  replacement_role_id?: number;
}
