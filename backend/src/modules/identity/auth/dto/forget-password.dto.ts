import { NormalizedEmail } from 'src/common/decorator/normalized-email.decorator';

export class ForgetPasswordDto {
  @NormalizedEmail()
  email: string;
}
