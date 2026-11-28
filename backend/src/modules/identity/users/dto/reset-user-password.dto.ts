import { IsBoolean, IsOptional, ValidateIf } from 'class-validator';
import { IsPasswordPolicy } from 'src/common/decorator/password-policy.decorator';

export class ResetUserPasswordDto {
  @ValidateIf((obj) => !obj.auto_generate_password)
  @IsPasswordPolicy()
  new_password: string;

  @IsBoolean()
  auto_generate_password: boolean;

  // Sets password_reset_required so the account is forced through
  // changePasswordForced-style flow on next login, regardless of whether
  // this password was generated or typed by the admin — either way it's a
  // password the account holder didn't choose. Optional, defaults to true
  // service-side: the safer default for an admin-initiated reset.
  @IsOptional()
  @IsBoolean()
  force_password_change?: boolean;
}
