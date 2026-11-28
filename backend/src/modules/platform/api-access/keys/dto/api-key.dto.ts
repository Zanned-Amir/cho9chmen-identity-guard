import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsIP,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { ACTION } from 'src/modules/identity/auth/types/auth.types';
import {
  API_KEY_RESOURCE,
  MAX_API_KEY_LIFETIME_DAYS,
} from '../../types/api-key.types';

/** One `{ resource, actions }` grant as submitted by the admin UI. The
 * server re-checks it against API_KEY_CAPABILITIES regardless — see
 * ApiKeyService.assertGrantable — so a hand-made request cannot grant
 * what the UI would never have offered. */
export class ApiKeyPermissionDto {
  @IsIn(Object.values(API_KEY_RESOURCE))
  resource: (typeof API_KEY_RESOURCE)[keyof typeof API_KEY_RESOURCE];

  @IsArray()
  @ArrayNotEmpty()
  @IsIn(Object.values(ACTION), { each: true })
  actions: (typeof ACTION)[keyof typeof ACTION][];
}

export class CreateApiKeyDto {
  @IsString()
  @MaxLength(120)
  label: string;

  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => ApiKeyPermissionDto)
  permissions: ApiKeyPermissionDto[];

  @IsOptional()
  @IsIn(['live', 'test'])
  environment?: 'live' | 'test';

  /**
   * Lifetime in days rather than an absolute date: the admin picks "3
   * months", not a calendar day, and the server decides what that means
   * from the moment of issue. Capped at a year and with no "never"
   * option — a credential living outside the building has to come up for
   * renewal.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_API_KEY_LIFETIME_DAYS)
  expires_in_days?: number;

  /**
   * Plain addresses only, validated per entry.
   *
   * ApiKeyGuard compares the caller against this list with an exact
   * string match, so anything that is not an address — a CIDR range, or
   * a typo — would silently never match and the key would be refused
   * from everywhere with no hint as to why. Rejecting it at the door is
   * kinder than storing a value that cannot work.
   */
  @IsOptional()
  @IsArray()
  @IsIP(undefined, { each: true })
  allowed_ips?: string[];
}

export class UpdateApiKeyDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  label?: string;

  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => ApiKeyPermissionDto)
  permissions?: ApiKeyPermissionDto[];

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_API_KEY_LIFETIME_DAYS)
  expires_in_days?: number;

  /**
   * Plain addresses only, validated per entry.
   *
   * ApiKeyGuard compares the caller against this list with an exact
   * string match, so anything that is not an address — a CIDR range, or
   * a typo — would silently never match and the key would be refused
   * from everywhere with no hint as to why. Rejecting it at the door is
   * kinder than storing a value that cannot work.
   */
  @IsOptional()
  @IsArray()
  @IsIP(undefined, { each: true })
  allowed_ips?: string[];
}

export class SetApiKeyStatusDto {
  /** Disable is reversible and keeps the row; revoke is permanent and
   * also kills any rotation grace still outstanding. */
  @IsBoolean()
  enabled: boolean;
}

export class RevokeApiKeyDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  reason?: string;
}
