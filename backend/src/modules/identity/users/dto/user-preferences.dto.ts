import { IsBoolean, IsIn, IsISO8601, IsObject, IsOptional } from 'class-validator';
import { ONBOARDING_STATUS, type OnboardingStatus } from '../types/users.types';
import {
  MaxJsonLength,
  ONBOARDING_ANSWERS_MAX_LENGTH,
} from './onboarding-answers.dto';

/**
 * `UserSettings.preferences` — marketing consent only.
 *
 * Every key a client may store has to appear here. The global
 * ValidationPipe runs with `whitelist: true`, which strips undeclared
 * properties from nested objects too — so an undeclared key is not
 * rejected, it is silently discarded. That is exactly how the
 * communication toggles were being lost before this DTO existed.
 */
export class UserPreferencesDto {
  // Communication consent.
  @IsOptional()
  @IsBoolean()
  newsletter?: boolean;

  @IsOptional()
  @IsBoolean()
  personalized_offers?: boolean;

  // Per-admin notification opt-ins. Add a key here (and in
  // UserPreferences) for each notification type staff can toggle.
  @IsOptional()
  @IsBoolean()
  notify_security_alerts?: boolean;

  @IsOptional()
  @IsBoolean()
  notify_weekly_summary?: boolean;
}

/**
 * `UserSettings.onboarding` — the flow's own state, separate from
 * preferences because it is lifecycle, not consent.
 */
export class OnboardingStateDto {
  @IsIn(Object.values(ONBOARDING_STATUS))
  status: OnboardingStatus;

  @IsOptional()
  @IsISO8601()
  triggered_at?: string | null;

  @IsOptional()
  @IsISO8601()
  resolved_at?: string | null;

  @IsOptional()
  @IsISO8601()
  updated_at?: string | null;

  @IsObject()
  @MaxJsonLength(ONBOARDING_ANSWERS_MAX_LENGTH)
  answers: Record<string, unknown>;
}
