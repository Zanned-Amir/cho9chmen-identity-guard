import { NormalizedEmail } from 'src/common/decorator/normalized-email.decorator';

export class UserAuthTelegramDto {
  @NormalizedEmail()
  email: string;
}
