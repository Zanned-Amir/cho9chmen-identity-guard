import { IsNotEmpty, IsString } from 'class-validator';

export class ConfirmChangeEmailDto {
  @IsString()
  @IsNotEmpty({ message: 'token is required' })
  token: string;
}
