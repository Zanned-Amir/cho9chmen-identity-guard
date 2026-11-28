import { PartialType, PickType } from '@nestjs/mapped-types';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsHexColor,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import {
  ORGANIZATION_MEMBER_STATUS,
  ORGANIZATION_STATUS,
  ORGANIZATION_TYPE,
  OWNER_ROLE_RANK,
  type OrganizationStatus,
  type OrganizationType,
} from '../types/organization.types';

const ORGANIZATION_LANGUAGES = ['en', 'fr', 'ar', 'tn'] as const;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SLUG_MESSAGE = 'can only contain lowercase letters, numbers and single hyphens';

/**
 * A user creating their own organization always gets a `default` one;
 * linking to a seller/provider is done by the code that owns that entity
 * (OrganizationService.createOrganization's `link`) or by the backoffice.
 */
export class CreateOrganizationDto {
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name: string;

  @IsString()
  @MinLength(2)
  @MaxLength(100)
  @Matches(SLUG, { message: `slug ${SLUG_MESSAGE}` })
  slug: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @IsOptional()
  @IsIn(ORGANIZATION_LANGUAGES)
  language?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  timezone?: string;

  @IsOptional()
  @IsHexColor()
  primary_color?: string | null;
}

/** What members with organization:update can change. */
export class UpdateOrganizationDto extends PartialType(
  PickType(CreateOrganizationDto, ['name', 'slug', 'description'] as const)
) {}

/** Backoffice moderation: also status, verification and the entity link. */
export class AdminUpdateOrganizationDto extends UpdateOrganizationDto {
  @IsOptional()
  @IsIn(Object.values(ORGANIZATION_STATUS))
  status?: OrganizationStatus;

  @IsOptional()
  @IsBoolean()
  is_verified?: boolean;

  @IsOptional()
  @IsIn(Object.values(ORGANIZATION_TYPE))
  type?: OrganizationType;

  @IsOptional()
  @ValidateIf((_o, value) => value !== null)
  @IsInt()
  type_id?: number | null;
}

export class UpdateOrganizationConfigDto extends PartialType(
  PickType(CreateOrganizationDto, ['language', 'timezone', 'primary_color'] as const)
) {
  @IsOptional()
  @IsBoolean()
  email_notifications_enabled?: boolean;

  @IsOptional()
  @IsBoolean()
  sms_notifications_enabled?: boolean;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown> | null;
}

export class AdminTransferOwnershipDto {
  @IsInt()
  new_owner_id: number;
}

export class TransferOwnershipDto extends AdminTransferOwnershipDto {
  @IsString()
  @IsNotEmpty()
  password: string;
}

export class UpdateOrganizationMemberDto {
  /** Any role of the organization (built-in or custom) except owner. */
  @IsOptional()
  @IsInt()
  role_id?: number;

  /** Suspend or reinstate; removal has its own endpoint. */
  @IsOptional()
  @IsIn([ORGANIZATION_MEMBER_STATUS.ACTIVE, ORGANIZATION_MEMBER_STATUS.SUSPENDED])
  status?: typeof ORGANIZATION_MEMBER_STATUS.ACTIVE | typeof ORGANIZATION_MEMBER_STATUS.SUSPENDED;
}

export class RemoveOrganizationMembersDto {
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(100)
  @IsInt({ each: true })
  user_ids: number[];
}

export class CreateOrganizationRoleDto {
  @IsString()
  @MinLength(2)
  @MaxLength(50)
  @Matches(SLUG, { message: `name ${SLUG_MESSAGE}` })
  name: string;

  @IsString()
  @MinLength(1)
  @MaxLength(100)
  label: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  permissions: string[];

  /** Must be below the creator's own role (the owner is 100). */
  @IsInt()
  @Min(1)
  @Max(OWNER_ROLE_RANK - 1)
  rank: number;
}

export class UpdateOrganizationRoleDto extends PartialType(CreateOrganizationRoleDto) {}

/** Same fields as creating directly, plus free-form details for the reviewer. */
export class CreateOrganizationRequestDto extends PickType(CreateOrganizationDto, [
  'name',
  'slug',
  'description',
  'language',
  'timezone',
] as const) {
  @IsOptional()
  @IsObject()
  details?: Record<string, unknown>;
}

/** The reviewer may fix the name or slug (taken since, or inappropriate). */
export class ApproveOrganizationRequestDto extends PartialType(
  PickType(CreateOrganizationDto, ['name', 'slug'] as const)
) {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  review_note?: string;
}

export class RejectOrganizationRequestDto {
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  review_note: string;
}

export class DeleteOrganizationDto {
  @IsString()
  @IsNotEmpty()
  password: string;
}
