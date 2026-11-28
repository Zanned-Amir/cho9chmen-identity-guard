import { PartialType } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsPhoneNumber,
  IsPostalCode,
  IsString,
  MaxLength,
} from 'class-validator';
import {
  USER_ADDRESS_LABEL,
  type UserAddressLabel,
} from '../types/users.types';

export class CreateUserAddressDto {
  @IsString()
  @MaxLength(100)
  full_name: string;

  @IsPhoneNumber()
  phone: string;

  @IsString()
  @MaxLength(255)
  address_line1: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  address_line2?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  state?: string;

  @IsOptional()
  // 'any' is required, not cosmetic: bare @IsPostalCode() passes `undefined`
  // as the locale and validator throws "Invalid locale 'undefined'" — a 500
  // on every address save. It never surfaced because this controller's DTOs
  // were imported with `import type`, which stopped the ValidationPipe from
  // running here at all. Tunisia has no entry in validator's locale list,
  // so 'any' (4-6 digits) is the correct choice regardless.
  @IsPostalCode('any')
  postal_code?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  country?: string;

  @IsOptional()
  @IsIn(Object.values(USER_ADDRESS_LABEL))
  label?: UserAddressLabel;

  @IsOptional()
  @IsBoolean()
  is_default?: boolean;
}

export class UpdateUserAddressDto extends PartialType(CreateUserAddressDto) {}
