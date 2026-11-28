import {
  ArrayUnique,
  IsArray,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
} from 'class-validator';
import { ACTION, RESSOURCE } from '../../auth/types/auth.types';
import { ROLE_SCOPES, type RoleScope } from '../types/users.types';

const RESOURCES = Object.values(RESSOURCE);
const ACTIONS = Object.values(ACTION);
const ROLE_SCOPE_VALUES = Object.values(ROLE_SCOPES);

const permissionRegex = new RegExp(
  `^(${RESOURCES.map((v) => v.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')).join('|')}):(${ACTIONS.join('|')})$`
);

export class CreateRoleDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsOptional()
  @IsString()
  label?: string | null;

  @IsOptional()
  @IsString()
  description?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @Matches(permissionRegex, {
    each: true,
    message: 'Each permission must follow resource:action format using allowed values only',
  })
  permissions?: string[] | null;

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  @IsIn(ROLE_SCOPE_VALUES, { each: true })
  scopes?: RoleScope[] | null;
}
