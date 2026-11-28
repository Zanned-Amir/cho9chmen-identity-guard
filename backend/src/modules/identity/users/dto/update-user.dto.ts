import { OmitType } from '@nestjs/swagger';

import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsPhoneNumber,
  IsString,
  MaxLength,
} from 'class-validator';
import { ACCOUNT_STATUS, type AccountStatusType } from '../types/users.types';
import { CreateUserDto } from './create-user.dto';

export class UpdateUserDto extends OmitType(CreateUserDto, [
  'email',
  'password',
  'auto_generate_password',
  'roles',
] as const) {
  @IsOptional()
  @IsIn(Object.values(ACCOUNT_STATUS))
  status?: AccountStatusType;
}

export class UpdateUserMeDto {
  // @IsOptional() alone let anything through — a number, an object, a
  // name of unbounded length — because ValidationPipe only rejects what
  // a decorator actually checks. RegisterDto caps the same column at
  // 100; the update path had no cap at all.
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  full_name?: string;

  // Omitted leaves the existing number untouched (TypeORM's save() skips
  // an `undefined` column rather than writing NULL — see decimalTransformer).
  // Sending "" to clear it would fail @IsPhoneNumber() instead, so this
  // endpoint can only set the number, not remove one already on file.
  @IsOptional()
  @IsPhoneNumber()
  phone_number?: string;
}
