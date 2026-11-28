import { IsBoolean, IsIn, IsOptional, IsString, IsUrl, MaxLength } from 'class-validator';

export const GUARD_LANGUAGES = ['aeb-Latn', 'fr', 'en', 'ar'] as const;
export type GuardLanguage = (typeof GUARD_LANGUAGES)[number];

/** What the browser extension knows about the page being opened. */
export class CheckPageDto {
  @IsUrl({ require_tld: false, require_protocol: true })
  @MaxLength(2048)
  url: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  title?: string;

  /** The page shows a password or card-number field. */
  @IsOptional()
  @IsBoolean()
  has_credential_field?: boolean;

  /** Language of the explanation (browser or app language). */
  @IsOptional()
  @IsIn(GUARD_LANGUAGES)
  language?: GuardLanguage;
}
