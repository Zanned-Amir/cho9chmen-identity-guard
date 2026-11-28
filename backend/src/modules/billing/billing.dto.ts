import { OmitType, PartialType } from '@nestjs/mapped-types';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
  type ValidationArguments,
  registerDecorator,
} from 'class-validator';
import {
  CURRENCIES,
  type Currency,
  PAYER_TYPE,
  PAYMENT_PROVIDER,
  PLAN_INTERVAL,
  type PayerType,
  type PaymentProviderName,
  type PlanFeatures,
  type PlanInterval,
} from './billing.types';
import type { InvoiceBillingDetails } from './invoices/invoice.entity';

const MAX_AMOUNT_MINOR = 1_000_000_000_000;

// ─── Payer side ──────────────────────────────────────────────────────────

export class PayInvoiceDto {
  @IsIn(Object.values(PAYMENT_PROVIDER))
  provider: PaymentProviderName;
}

export class SubscribeDto {
  @IsString()
  @MaxLength(50)
  plan_code: string;

  @IsIn(CURRENCIES)
  currency: Currency;
}

export class ChangePlanDto {
  @IsString()
  @MaxLength(50)
  plan_code: string;
}

// ─── Backoffice: invoices and payments ───────────────────────────────────

export class InvoiceLineDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  label: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsInt()
  @Min(1)
  @Max(1_000_000)
  quantity: number;

  /** Minor units (millimes / cents). */
  @IsInt()
  @Min(0)
  @Max(MAX_AMOUNT_MINOR)
  unit_amount_minor: number;

  /** Percent, e.g. 19. */
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  tax_rate?: number;
}

export class CreateInvoiceDto {
  @IsIn(Object.values(PAYER_TYPE))
  payer_type: PayerType;

  @IsInt()
  payer_id: number;

  @IsIn(CURRENCIES)
  currency: Currency;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => InvoiceLineDto)
  items: InvoiceLineDto[];

  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(365)
  due_days?: number;

  /** false keeps it a draft, issued later. Default true. */
  @IsOptional()
  @IsBoolean()
  issue?: boolean;

  /** Overrides the payer's name/email snapshot (company, tax id, address…). */
  @IsOptional()
  @IsObject()
  billing_details?: InvoiceBillingDetails;
}

export class RefundDto {
  /** Minor units; omitted = everything still refundable. */
  @IsOptional()
  @IsInt()
  @Min(1)
  amount_minor?: number;
}

// ─── Backoffice: plans ───────────────────────────────────────────────────

/** { feature: boolean | number }, nothing else. */
function IsPlanFeatures() {
  return (object: object, propertyName: string) =>
    registerDecorator({
      name: 'isPlanFeatures',
      target: object.constructor,
      propertyName,
      validator: {
        validate: (value: unknown) =>
          typeof value === 'object' &&
          value !== null &&
          !Array.isArray(value) &&
          Object.entries(value).every(
            ([key, v]) =>
              /^[a-z][a-z0-9_]{0,49}$/.test(key) &&
              (typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v)))
          ),
        defaultMessage: (args: ValidationArguments) =>
          `${args.property} must map snake_case keys to booleans or numbers`,
      },
    });
}

export class PlanPriceDto {
  @IsIn(CURRENCIES)
  currency: Currency;

  @IsInt()
  @Min(0)
  @Max(MAX_AMOUNT_MINOR)
  amount_minor: number;
}

function UniqueCurrencies() {
  return (object: object, propertyName: string) =>
    registerDecorator({
      name: 'uniqueCurrencies',
      target: object.constructor,
      propertyName,
      validator: {
        validate: (value: unknown) =>
          !Array.isArray(value) ||
          new Set(value.map((p: PlanPriceDto) => p?.currency)).size === value.length,
        defaultMessage: () => 'prices must have one entry per currency',
      },
    });
}

export class CreatePlanDto {
  @Matches(/^[a-z0-9]+(?:[-_][a-z0-9]+)*$/, {
    message: 'code must be lowercase, e.g. pro or team-yearly',
  })
  @MaxLength(50)
  code: string;

  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsIn(Object.values(PLAN_INTERVAL))
  interval: PlanInterval;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(365)
  trial_days?: number;

  @IsOptional()
  @IsPlanFeatures()
  features?: PlanFeatures;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @IsOptional()
  @IsInt()
  sort_order?: number;

  @IsArray()
  @ArrayMinSize(1)
  @UniqueCurrencies()
  @ValidateNested({ each: true })
  @Type(() => PlanPriceDto)
  prices: PlanPriceDto[];
}

/** The code is permanent (clients and code refer to it). */
export class UpdatePlanDto extends PartialType(OmitType(CreatePlanDto, ['code'] as const)) {}
