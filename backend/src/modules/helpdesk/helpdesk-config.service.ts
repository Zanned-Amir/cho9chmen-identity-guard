import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { AppException } from 'src/common/errors/app.exception';
import { ERROR_CODE } from 'src/common/errors/error-codes';
import { Team } from 'src/modules/identity/teams/entities/team.entity';
import { IsNull, Repository } from 'typeorm';
import type { SlaPolicyDto, TagDto, UpdateSlaPolicyDto } from './dto/helpdesk.dto';
import { SlaPolicy } from './entities/sla-policy.entity';
import { TicketTag } from './entities/ticket-tag.entity';

/** Backoffice configuration: tags and SLA policies. */
@Injectable()
export class HelpdeskConfigService {
  constructor(
    @InjectRepository(TicketTag)
    private readonly tagRepository: Repository<TicketTag>,
    @InjectRepository(SlaPolicy)
    private readonly policyRepository: Repository<SlaPolicy>
  ) {}

  listTags() {
    return this.tagRepository.find({ order: { name: 'ASC' } });
  }

  async createTag(dto: TagDto) {
    if (await this.tagRepository.exists({ where: { name: dto.name } })) {
      throw AppException.conflict(ERROR_CODE.HELPDESK_TAG_EXISTS, { name: dto.name });
    }
    return this.tagRepository.save(
      this.tagRepository.create({ name: dto.name, color: dto.color ?? null })
    );
  }

  async updateTag(id: number, dto: Partial<TagDto>) {
    const tag = await this.tagRepository.findOne({ where: { id } });
    if (!tag) throw new NotFoundException('Tag not found');
    if (
      dto.name &&
      dto.name !== tag.name &&
      (await this.tagRepository.exists({ where: { name: dto.name } }))
    ) {
      throw AppException.conflict(ERROR_CODE.HELPDESK_TAG_EXISTS, { name: dto.name });
    }
    Object.assign(tag, dto);
    return this.tagRepository.save(tag);
  }

  async deleteTag(id: number) {
    const result = await this.tagRepository.delete({ id });
    if (!result.affected) throw new NotFoundException('Tag not found');
    return { deleted: true };
  }

  listPolicies() {
    return this.policyRepository.find({
      relations: ['team'],
      order: { team_id: 'ASC', priority: 'ASC' },
    });
  }

  async createPolicy(dto: SlaPolicyDto) {
    const team_id = dto.team ? await this.teamId(dto.team) : null;
    await this.assertFree(dto.priority, team_id);
    const { team: _slug, ...fields } = dto;
    return this.policyRepository.save(this.policyRepository.create({ ...fields, team_id }));
  }

  /** Applies to tickets created (or re-prioritised) from now on. */
  async updatePolicy(id: number, dto: UpdateSlaPolicyDto) {
    const policy = await this.policyRepository.findOne({ where: { id } });
    if (!policy) throw new NotFoundException('SLA policy not found');
    const { team, ...fields } = dto;
    const team_id = team === undefined ? policy.team_id : team ? await this.teamId(team) : null;
    const priority = fields.priority ?? policy.priority;
    if (priority !== policy.priority || team_id !== policy.team_id)
      await this.assertFree(priority, team_id);
    Object.assign(policy, fields, { team_id });
    return this.policyRepository.save(policy);
  }

  async deletePolicy(id: number) {
    const result = await this.policyRepository.delete({ id });
    if (!result.affected) throw new NotFoundException('SLA policy not found');
    return { deleted: true };
  }

  private async assertFree(priority: string, team_id: number | null) {
    const taken = await this.policyRepository.exists({
      where: { priority: priority as SlaPolicy['priority'], team_id: team_id ?? IsNull() },
    });
    if (taken)
      throw AppException.conflict(ERROR_CODE.HELPDESK_SLA_POLICY_EXISTS, { priority, team_id });
  }

  private async teamId(slug: string) {
    const team = await this.policyRepository.manager.findOne(Team, {
      where: { slug },
      select: ['id'],
    });
    if (!team) throw new NotFoundException(`Team '${slug}' not found`);
    return team.id;
  }
}
