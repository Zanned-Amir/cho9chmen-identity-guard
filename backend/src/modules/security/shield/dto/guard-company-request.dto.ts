import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const DOMAIN = /^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)+$/;
const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateGuardCompanyRequestDto {
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  company_name: string;

  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  contact_name: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail()
  @MaxLength(254)
  contact_email: string;

  @IsOptional()
  @Transform(trim)
  @Matches(/^[+0-9 ().-]{6,30}$/)
  contact_phone?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  employees?: number;

  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @Matches(DOMAIN, { message: 'login_domain must be a domain such as mail.company.tn' })
  login_domain?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(1000)
  message?: string;

  /** Honeypot: hidden in the form, so only bots fill it. */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  website?: string;
}

export class ApproveGuardCompanyRequestDto {
  /** Our team may correct the company name (typo, already taken). */
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  company_name?: string;
}

export class RejectGuardCompanyRequestDto {
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(500)
  review_note: string;
}

/** Backoffice only: our team creates a company directly (no public request needed). */
export class CreateGuardCompanyDto {
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  company_name: string;

  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  contact_name: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail()
  @MaxLength(254)
  contact_email: string;

  @IsOptional()
  @Transform(trim)
  @Matches(/^[+0-9 ().-]{6,30}$/)
  contact_phone?: string;

  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @Matches(DOMAIN, { message: 'login_domain must be a domain such as mail.company.tn' })
  login_domain?: string;
}
