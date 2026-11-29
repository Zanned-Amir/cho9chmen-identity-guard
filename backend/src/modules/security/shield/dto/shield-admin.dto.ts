import { PartialType } from '@nestjs/mapped-types';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

const DOMAIN = /^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)+$/;

export const ALERT_WEBHOOK_URL =
  /^https:\/\/(hooks\.slack\.com\/(services|triggers|workflows)\/|[a-z0-9-]+\.webhook\.office\.com\/|[a-z0-9.-]+\.logic\.azure\.com(:443)?\/)[\w\-./?=&%:]+$/i;

export class CreateProtectedBrandDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name: string;

  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  keywords: string[];

  @IsArray()
  @ArrayMaxSize(30)
  @Matches(DOMAIN, { each: true, message: 'Each official domain must look like example.tn' })
  official_domains: string[];

  @IsOptional()
  @IsString()
  @MaxLength(60)
  category?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  logo_url?: string;

  @IsOptional()
  @IsBoolean()
  verified?: boolean;

  @IsOptional()
  @IsBoolean()
  is_demo?: boolean;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

export class UpdateProtectedBrandDto extends PartialType(CreateProtectedBrandDto) {}

export class UpdateGuardPolicyDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  block_threshold?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  warn_threshold?: number;

  @IsOptional()
  @IsBoolean()
  ai_enabled?: boolean;

  @IsOptional()
  @IsIn(['claude-opus-5-5', 'claude-haiku-5-5'])
  ai_model?: string;

  @IsOptional()
  @IsBoolean()
  allow_override?: boolean;
}

export class UpdateOrganizationGuardSettingsDto {
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @Matches(DOMAIN, { each: true, message: 'Each login domain must look like mail.company.tn' })
  login_domains?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  keywords?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @Matches(DOMAIN, { each: true, message: 'Each blocked site must look like wetransfer.com' })
  blocked_domains?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @Matches(DOMAIN, { each: true, message: 'Each trusted site must look like partner.tn' })
  trusted_domains?: string[];

  @IsOptional()
  @IsIn(['block', 'warn'])
  mode?: 'block' | 'warn';

  @IsOptional()
  @IsBoolean()
  allow_override?: boolean;

  @IsOptional()
  @IsIn(['fr', 'en', 'ar', 'aeb'])
  default_language?: string;

  /** Security team mailbox for imitation alerts; null or '' turns email alerts off. */
  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== '')
  @IsEmail()
  @MaxLength(254)
  alert_email?: string | null;
}

/** Slack or Microsoft Teams incoming webhook (https, known hosts only: no SSRF). */
export class ConnectOrganizationAlertWebhookDto {
  @IsString()
  @MaxLength(500)
  @Matches(ALERT_WEBHOOK_URL, {
    message:
      'Use a Slack (hooks.slack.com) or Microsoft Teams (webhook.office.com / logic.azure.com) webhook URL',
  })
  url: string;
}

export class RecordGuardOverrideDto {
  @IsIn(['warn', 'block'])
  verdict_action: 'warn' | 'block';
}

/** Backoffice review: which of a company's login domains are really its own. */
export class ApproveOrganizationLoginDomainsDto {
  @IsArray()
  @ArrayMaxSize(30)
  @Matches(DOMAIN, { each: true })
  approved_login_domains: string[];
}

export class EnrollGuardDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(16)
  code: string;

  /** e.g. "Chrome · Windows", shown in the company's device list. */
  @IsOptional()
  @IsString()
  @MaxLength(80)
  device_label?: string;
}

export class UpdateMemberMaxDevicesDto {
  @IsInt()
  @Min(1)
  @Max(20)
  max_devices: number;
}

export class SendMemberCodeDto {
  @IsOptional()
  @IsInt()
  user_id?: number;
}

export const GUARD_AI_MODELS = ['claude-haiku-5-5', 'claude-opus-5-5'] as const;

/** A company connects its own Anthropic key from the enterprise console. */
export class ConnectOrganizationAiKeyDto {
  @IsString()
  @MaxLength(300)
  @Matches(/^sk-ant-[A-Za-z0-9_-]{20,}$/, {
    message: 'Collez une clé Anthropic (elle commence par sk-ant-).',
  })
  api_key: string;

  @IsOptional()
  @IsIn(GUARD_AI_MODELS)
  ai_model?: (typeof GUARD_AI_MODELS)[number];
}

export class SendEnrollmentCodeDto {
  /** Omit to send the code to every active member. */
  @IsOptional()
  @IsInt()
  @Min(1)
  user_id?: number;
}
