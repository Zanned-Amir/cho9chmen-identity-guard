import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import {
  PUSH_DEVICE_PLATFORMS,
  type PushDevicePlatform,
} from '../types/push.types';

export class RegisterPushDeviceDto {
  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  token: string;

  /** Stable per-install id, so a device handed a fresh token updates its
   * existing row rather than adding a second live one. */
  @IsOptional()
  @IsString()
  @MaxLength(255)
  device_id?: string;

  @IsIn(Object.values(PUSH_DEVICE_PLATFORMS), {
    message: `platform must be one of: ${Object.values(PUSH_DEVICE_PLATFORMS).join(', ')}`,
  })
  platform: PushDevicePlatform;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  device_name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  app_version?: string;
}

export class UnregisterPushDeviceDto {
  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  token: string;
}
