import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { AppException } from 'src/common/errors/app.exception';
import { ERROR_CODE } from 'src/common/errors/error-codes';
import { Repository } from 'typeorm';
import type { Currency } from '../billing.types';
import type { CreatePlanDto, UpdatePlanDto } from './dto/plan.dto';
import { PlanPrice } from './entities/plan-price.entity';
import { Plan } from './entities/plan.entity';
import { Subscription } from './entities/subscription.entity';

@Injectable()
export class PlansService {
  constructor(
    @InjectRepository(Plan)
    private readonly planRepository: Repository<Plan>
  ) {}

  /** The public catalogue. */
  listActive() {
    return this.planRepository.find({
      where: { is_active: true },
      relations: ['prices'],
      order: { sort_order: 'ASC', id: 'ASC' },
    });
  }

  listAll() {
    return this.planRepository.find({
      relations: ['prices'],
      order: { sort_order: 'ASC', id: 'ASC' },
    });
  }

  async get(plan_id: number) {
    const plan = await this.planRepository.findOne({
      where: { id: plan_id },
      relations: ['prices'],
    });
    if (!plan) throw new NotFoundException('Plan not found');
    return plan;
  }

  /** An active plan and its price in that currency, or a refusal. */
  async getSubscribable(code: string, currency: Currency) {
    const plan = await this.planRepository.findOne({ where: { code }, relations: ['prices'] });
    if (!plan?.is_active) throw AppException.badRequest(ERROR_CODE.PLAN_NOT_AVAILABLE, { code });
    const price = plan.prices.find((p) => p.currency === currency);
    if (!price) {
      throw AppException.badRequest(ERROR_CODE.PLAN_PRICE_NOT_AVAILABLE, { code, currency });
    }
    return { plan, price };
  }

  async create(dto: CreatePlanDto) {
    if (await this.planRepository.exists({ where: { code: dto.code } })) {
      throw AppException.conflict(ERROR_CODE.PLAN_CODE_TAKEN, { code: dto.code });
    }
    const plan = this.planRepository.create({
      ...dto,
      features: dto.features ?? {},
      prices: dto.prices.map((p) => Object.assign(new PlanPrice(), p)),
    });
    return this.planRepository.save(plan);
  }

  /**
   * `prices`, when given, replaces the whole set. Existing subscribers are
   * billed at the new price from their next renewal.
   */
  async update(plan_id: number, dto: UpdatePlanDto) {
    return this.planRepository.manager.transaction(async (manager) => {
      const plan = await manager.findOne(Plan, { where: { id: plan_id } });
      if (!plan) throw new NotFoundException('Plan not found');

      const { prices, ...fields } = dto;
      Object.assign(plan, fields);
      await manager.save(plan);

      if (prices) {
        await manager.delete(PlanPrice, { plan_id });
        await manager.save(prices.map((p) => manager.create(PlanPrice, { ...p, plan_id })));
      }
      return manager.findOneOrFail(Plan, { where: { id: plan_id }, relations: ['prices'] });
    });
  }

  /** Only a plan nobody ever subscribed to; otherwise deactivate it. */
  async delete(plan_id: number) {
    const used = await this.planRepository.manager.exists(Subscription, {
      where: [{ plan_id }, { pending_plan_id: plan_id }],
    });
    if (used) throw AppException.conflict(ERROR_CODE.PLAN_IN_USE);
    const result = await this.planRepository.delete({ id: plan_id });
    if (!result.affected) throw new NotFoundException('Plan not found');
    return { deleted: true };
  }
}
