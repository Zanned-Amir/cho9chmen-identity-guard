import { IsIn, IsNotEmpty, IsString } from 'class-validator';
import { IsPasswordPolicy } from 'src/common/decorator/password-policy.decorator';
import { NormalizedEmail } from 'src/common/decorator/normalized-email.decorator';

export class LoginDto {
  @NormalizedEmail()
  email: string;

  @IsNotEmpty()
  @IsString()
  password: string;

  @IsIn(['backoffice', 'customer'], {
    message: 'login_scope must be either backoffice or customer',
  })
  login_scope: 'backoffice' | 'customer';
}

export class verifyPasswordDto {
  @IsPasswordPolicy()
  password: string;
}
