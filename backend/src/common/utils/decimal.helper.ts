import { BadRequestException } from '@nestjs/common';
import Decimal from 'decimal.js';

Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_UP });

export class DecimalHelper {
  static of(value: Decimal.Value | null | undefined): Decimal {
    if (value === null || value === undefined) {
      throw new BadRequestException('Amount is required');
    }
    return new Decimal(value);
  }

  static ofNullable(value: Decimal.Value | null | undefined): Decimal | null {
    if (value === null || value === undefined) return null;
    return new Decimal(value);
  }

  static toDbString(value: Decimal.Value, scale = 3): string {
    return new Decimal(value).toFixed(scale);
  }

  static toNumber(value: Decimal.Value): number {
    return new Decimal(value).toNumber();
  }

  static add(a: Decimal.Value, b: Decimal.Value): Decimal {
    return new Decimal(a).plus(b);
  }

  static subtract(a: Decimal.Value, b: Decimal.Value): Decimal {
    return new Decimal(a).minus(b);
  }

  static multiply(a: Decimal.Value, b: Decimal.Value): Decimal {
    return new Decimal(a).times(b);
  }

  static divide(a: Decimal.Value, b: Decimal.Value): Decimal {
    return new Decimal(a).dividedBy(b);
  }

  static min(a: Decimal.Value, b: Decimal.Value): Decimal {
    return Decimal.min(a, b);
  }

  static max(a: Decimal.Value, b: Decimal.Value): Decimal {
    return Decimal.max(a, b);
  }

  static isPositive(value: Decimal.Value): boolean {
    return new Decimal(value).gt(0);
  }

  static isZero(value: Decimal.Value): boolean {
    return new Decimal(value).eq(0);
  }

  static isNegative(value: Decimal.Value): boolean {
    return new Decimal(value).lt(0);
  }

  static equals(a: Decimal.Value, b: Decimal.Value): boolean {
    return new Decimal(a).eq(b);
  }

  static lessThan(a: Decimal.Value, b: Decimal.Value): boolean {
    return new Decimal(a).lt(b);
  }

  static lessThanOrEqual(a: Decimal.Value, b: Decimal.Value): boolean {
    return new Decimal(a).lte(b);
  }

  static greaterThan(a: Decimal.Value, b: Decimal.Value): boolean {
    return new Decimal(a).gt(b);
  }

  static greaterThanOrEqual(a: Decimal.Value, b: Decimal.Value): boolean {
    return new Decimal(a).gte(b);
  }

  static assertPositive(
    value: Decimal.Value,
    message = 'Amount must be greater than 0',
  ): Decimal {
    const decimalValue = new Decimal(value);

    if (!decimalValue.isFinite() || decimalValue.lte(0)) {
      throw new BadRequestException(message);
    }

    return decimalValue;
  }
}
