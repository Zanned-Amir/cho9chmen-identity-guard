import { Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import {
  BACKOFFICE_PASSWORD_POLICIES,
  type BackofficePasswordPolicy,
} from '../types/app-config.types';

export class UpdateAppConfigSecurityDto {
  @IsOptional()
  @IsBoolean()
  backoffice_m2fa_enabled?: boolean;

  /** Off marks a new account verified at creation instead of making it
   * confirm an e-mail address first. */
  @IsOptional()
  @IsBoolean()
  require_email_confirmation?: boolean;

  @IsOptional()
  @IsEnum(BACKOFFICE_PASSWORD_POLICIES)
  backoffice_password_policy?: BackofficePasswordPolicy;

  @IsOptional()
  @Type(() => Number)
  session_expiration_minutes?: number;

  @IsOptional()
  @IsBoolean()
  alert_on_new_device?: boolean;

  @IsOptional()
  @IsBoolean()
  turnstile_enabled?: boolean;

  /** The public site key only — the secret key never leaves the server's
   * own .env (TURNSTILE_SECRET_KEY), let alone rides in a settings form. */
  @IsOptional()
  @IsString()
  @MaxLength(255)
  turnstile_site_key?: string;
}
