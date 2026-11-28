import { IsString } from 'class-validator';
import { IsPasswordPolicy } from 'src/common/decorator/password-policy.decorator';

export class ForceChangePasswordDto {
  @IsPasswordPolicy()
  new_password: string;

  @IsString()
  token: string;
}
