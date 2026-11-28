import { IsIn, IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { GUARD_LANGUAGES, type GuardLanguage } from './check-page.dto';

/** Expo push tokens only: anything else would make Expo reject the whole batch. */
const EXPO_PUSH_TOKEN = /^Expo(nent)?PushToken\[[A-Za-z0-9_-]{10,120}\]$/;

export class UnregisterGuardPushDeviceDto {
  @IsString()
  @Matches(EXPO_PUSH_TOKEN)
  token: string;
}

export class RegisterGuardPushDeviceDto extends UnregisterGuardPushDeviceDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(16)
  code: string;

  @IsOptional()
  @IsIn(GUARD_LANGUAGES)
  language?: GuardLanguage;
}
