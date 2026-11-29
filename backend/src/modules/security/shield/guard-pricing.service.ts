import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { UpdateGuardPricingDto } from './dto/guard-pricing.dto';
import {
  DEFAULT_PRICING_TIERS,
  GuardPricing,
  PRICING_MODEL_VERSION,
} from './entities/guard-pricing.entity';

/** Postgres numerics come back as strings; the site and estimator need numbers. */
const toPublic = (p: GuardPricing) => ({
  currency: 'DT',
  free_seats: p.free_seats,
  min_seats: p.min_seats,
  seat_step: p.seat_step,
  tiers: [...p.tiers].sort((a, b) => a.min_seats - b.min_seats),
  quote_from_seats: p.quote_from_seats,
  annual_discount_pct: Number(p.annual_discount_pct),
  own_ai_key_discount_pct: Number(p.own_ai_key_discount_pct),
  nonprofit_discount_pct: Number(p.nonprofit_discount_pct),
  vat_pct: Number(p.vat_pct),
  trial_days: p.trial_days,
  updated_at: p.updated_at,
});

@Injectable()
export class GuardPricingService {
  constructor(@InjectRepository(GuardPricing) private readonly pricing: Repository<GuardPricing>) {}

  private async getRow() {
    const row = await this.pricing.findOne({ where: { id: 1 } });
    if (row && row.model_version >= PRICING_MODEL_VERSION) return row;
    if (row) {
      // One-time move to the 50-seat minimum / packs of 10 model; later edits are kept.
      Object.assign(row, {
        free_seats: 0,
        min_seats: 50,
        seat_step: 10,
        quote_from_seats: 2000,
        tiers: DEFAULT_PRICING_TIERS,
        model_version: PRICING_MODEL_VERSION,
      });
      return this.pricing.save(row);
    }
    return this.pricing.save(
      this.pricing.create({
        id: 1,
        tiers: DEFAULT_PRICING_TIERS,
        model_version: PRICING_MODEL_VERSION,
      })
    );
  }

  async getGuardPricing() {
    return toPublic(await this.getRow());
  }

  async updateGuardPricing(dto: UpdateGuardPricingDto) {
    const row = await this.getRow();
    Object.assign(row, dto);
    const tiers = [...row.tiers].sort((a, b) => a.min_seats - b.min_seats);
    if (new Set(tiers.map((t) => t.min_seats)).size !== tiers.length) {
      throw new BadRequestException('Two brackets start at the same number of employees');
    }
    if (row.free_seats >= row.min_seats) {
      throw new BadRequestException('Free seats must stay below the minimum paid plan');
    }
    if (tiers[0].min_seats > row.min_seats) {
      throw new BadRequestException(
        'The first bracket must start at or below the minimum paid plan'
      );
    }
    if (
      tiers.some((t) => t.min_seats % row.seat_step !== 0) ||
      row.min_seats % row.seat_step !== 0
    ) {
      throw new BadRequestException(
        'Brackets and the minimum must be multiples of the seat pack size'
      );
    }
    row.tiers = tiers;
    return toPublic(await this.pricing.save(row));
  }
}
