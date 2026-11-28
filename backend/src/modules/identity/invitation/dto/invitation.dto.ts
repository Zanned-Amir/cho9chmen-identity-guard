import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { NormalizedEmail } from 'src/common/decorator/normalized-email.decorator';
import { MAX_INVITATION_EXPIRY_DAYS } from '../types/invitation.types';

export class CreateOrganizationInvitationDto {
  @NormalizedEmail()
  email: string;

  /** An organization role (GET /organizations/current/roles); defaults to member. */
  @IsOptional()
  @IsInt()
  role_id?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_INVITATION_EXPIRY_DAYS)
  expires_in_days?: number;

  /**
   * Off to skip the email: the invitee still sees it in GET /invitations/me
   * once signed in. The link's token is never returned by the API.
   */
  @IsOptional()
  @IsBoolean()
  send_email?: boolean;
}

export class CreateOrganizationInvitationBulkDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => CreateOrganizationInvitationDto)
  invitations: CreateOrganizationInvitationDto[];
}

export class AcceptInvitationByTokenDto {
  @IsString()
  @IsNotEmpty()
  token: string;
}
