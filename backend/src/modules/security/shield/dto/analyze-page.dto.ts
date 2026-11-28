import { IsArray, IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { CheckPageDto } from './check-page.dto';

export type { GuardLanguage } from './check-page.dto';

export const CREDENTIAL_FIELD_KINDS = ['password', 'card', 'otp', 'national_id'] as const;
export type CredentialFieldKind = (typeof CREDENTIAL_FIELD_KINDS)[number];

const SCREENSHOT_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

/**
 * Sent only when an unknown domain shows a credential field. Never contains
 * what the user typed: field kinds come from types/attributes, not values.
 */
export class AnalyzePageDto extends CheckPageDto {
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  visible_text?: string;

  /** Domain the credential form submits to (from the form's action attribute). */
  @IsOptional()
  @IsString()
  @MaxLength(253)
  form_action_domain?: string;

  @IsOptional()
  @IsArray()
  @IsIn(CREDENTIAL_FIELD_KINDS, { each: true })
  field_kinds?: CredentialFieldKind[];

  /** Visible-tab capture, base64 without the data: prefix (~2 MB max). */
  @IsOptional()
  @IsString()
  @MaxLength(2_800_000)
  @Matches(/^[A-Za-z0-9+/]+={0,2}$/)
  screenshot_base64?: string;

  @IsOptional()
  @IsIn(SCREENSHOT_TYPES)
  screenshot_media_type?: (typeof SCREENSHOT_TYPES)[number];
}
