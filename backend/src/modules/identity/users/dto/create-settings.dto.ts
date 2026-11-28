import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { SETTINGS_LANGUAGE, SETTINGS_THEME } from '../types/users.types';
import { UserPreferencesDto } from './user-preferences.dto';

export class CreateSettingsDto {
  @IsIn(Object.values(SETTINGS_THEME))
  theme: string;

  @IsBoolean()
  notifications_enabled: boolean;

  @IsString()
  @IsIn(Object.values(SETTINGS_LANGUAGE))
  language: string;

  // Was absent entirely, so the global ValidationPipe (whitelist: true)
  // stripped it off every settings request before the service ever saw it
  // — silently, since forbidNonWhitelisted is false.
  //
  // Onboarding is deliberately NOT settable here. It has its own
  // endpoints (UsersController's `onboarding/me` group) because its
  // status and timestamps are server-owned transitions: exposing them on
  // a generic PATCH would let any client claim a completed flow it never
  // ran, or reopen a resolved one.
  @IsOptional()
  @ValidateNested()
  @Type(() => UserPreferencesDto)
  preferences?: UserPreferencesDto;
}
