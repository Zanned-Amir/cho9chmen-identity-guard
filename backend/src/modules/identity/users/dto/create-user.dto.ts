import { OmitType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsNumber,
  IsOptional,
  IsPhoneNumber,
  IsString,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { IsPasswordPolicy } from 'src/common/decorator/password-policy.decorator';
import { NormalizedEmail } from 'src/common/decorator/normalized-email.decorator';
export class CreateUserDto {
  @NormalizedEmail()
  email: string;

  @IsString()
  full_name: string;

  @ValidateIf((obj) => !obj.auto_generate_password)
  @IsPasswordPolicy()
  password: string;

  @IsArray()
  @IsNumber({}, { each: true })
  roles?: number[];

  @IsOptional()
  @IsPhoneNumber()
  phone_number?: string;

  @IsBoolean()
  @IsOptional()
  is_verified?: boolean;

  @IsBoolean()
  @IsOptional()
  is_m2fa_enabled?: boolean;

  @IsBoolean()
  @IsOptional()
  auto_generate_password?: boolean;
}

export class CreateUserBulkDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateUserDto)
  users: CreateUserDto[];
}

export class InviteUserDto extends OmitType(CreateUserDto, [
  'password',
  'auto_generate_password',
  'roles',
] as const) {}

export class InviteBackofficeMemberDto extends OmitType(CreateUserDto, [
  'password',
  'auto_generate_password',
] as const) {}

export class InviteUserBulkDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InviteUserDto)
  users: InviteUserDto[];
}

export class InviteBackofficeMemberBulkDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InviteBackofficeMemberDto)
  users: InviteBackofficeMemberDto[];
}
