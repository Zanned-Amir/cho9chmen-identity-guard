import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsNumber,
  IsOptional,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class GuardPricingTierDto {
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  min_seats: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(10_000)
  price: number;
}

export class UpdateGuardPricingDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000)
  free_seats?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100_000)
  min_seats?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000)
  seat_step?: number;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => GuardPricingTierDto)
  tiers?: GuardPricingTierDto[];

  @IsOptional()
  @IsInt()
  @Min(1)
  quote_from_seats?: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(90)
  annual_discount_pct?: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(90)
  own_ai_key_discount_pct?: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(90)
  nonprofit_discount_pct?: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(50)
  vat_pct?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(365)
  trial_days?: number;
}
