import { IsNotEmpty, IsString } from 'class-validator';
import { NormalizedEmail } from 'src/common/decorator/normalized-email.decorator';

export class SendChangeEmailDto {
  @NormalizedEmail()
  @IsNotEmpty({ message: 'new_email is required' })
  new_email: string;

  @IsString()
  password: string;
}
