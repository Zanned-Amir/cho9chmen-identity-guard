import {
  IsNotEmpty,
  IsOptional,
  IsPhoneNumber,
  IsString,
  MaxLength,
} from 'class-validator';
import { IsValidCountryCode } from 'src/common/decorator/is-valide-country-code.decorator';
import { IsPasswordPolicy } from 'src/common/decorator/password-policy.decorator';
import { NormalizedEmail } from 'src/common/decorator/normalized-email.decorator';

export class RegisterDto {
  @NormalizedEmail()
  email: string;

  @IsPasswordPolicy()
  password: string;

  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  full_name: string;

  @IsOptional()
  @IsPhoneNumber()
  phone_number?: string;

  @IsOptional()
  @IsValidCountryCode()
  country_code?: string;

  // Not @IsNotEmpty(): whether this is actually required depends on
  // AppConfig.turnstile_enabled, which the DTO layer doesn't know about
  // — TurnstileGuard checks that itself, reading this straight off the
  // raw request body before this DTO is even validated.
  @IsOptional()
  @IsString()
  turnstile_token?: string;
}
