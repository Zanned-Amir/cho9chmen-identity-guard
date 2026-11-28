import { IsEmail, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateAppConfigDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  app_name?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsEmail()
  contact_email?: string;

  @IsOptional()
  @IsString()
  contact_phone?: string;

  @IsOptional()
  @IsString()
  timezone?: string;
}
