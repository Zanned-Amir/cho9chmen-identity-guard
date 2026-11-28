import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { UpdateGuardPricingDto } from './dto/guard-pricing.dto';
import { DEFAULT_PRICING_TIERS, GuardPricing } from './entities/guard-pricing.entity';

/** Postgres numerics come back as strings; the site and estimator need numbers. */
const toPublic = (p: GuardPricing) => ({
  currency: 'DT',
  free_seats: p.free_seats,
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
    if (row) return row;
    return this.pricing.save(this.pricing.create({ id: 1, tiers: DEFAULT_PRICING_TIERS }));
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
    if (tiers[0].min_seats <= row.free_seats) {
      throw new BadRequestException('The first paid bracket must start above the free seats');
    }
    row.tiers = tiers;
    return toPublic(await this.pricing.save(row));
  }
}
