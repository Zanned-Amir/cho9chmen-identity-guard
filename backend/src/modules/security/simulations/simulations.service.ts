import { Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type PaginateQuery, paginate } from 'nestjs-paginate';
import type { Organization } from 'src/modules/identity/organization/entities/organization.entity';
import type { User } from 'src/modules/identity/users/entities/user.entity';
import { Repository } from 'typeorm';
import { AiAnalyzerService } from '../analysis/ai-analyzer.service';
import type { CreateSimulationDto } from './dto/simulation.dto';
import { PhishingSimulation } from './entities/phishing-simulation.entity';

@Injectable()
export class SimulationsService {
  constructor(
    @InjectRepository(PhishingSimulation)
    private readonly simulations: Repository<PhishingSimulation>,
    private readonly ai: AiAnalyzerService
  ) {}

  async createSimulation(org: Organization, user: User, dto: CreateSimulationDto) {
    const language = dto.language ?? 'fr';
    const generated = await this.ai.generateSimulation({
      organization_name: org.name,
      scenario: dto.scenario,
      difficulty: dto.difficulty,
      language,
    });
    if (!generated) {
      throw new ServiceUnavailableException('The AI service is unavailable, try again in a moment');
    }
    return this.simulations.save(
      this.simulations.create({
        organization_id: org.id,
        created_by_id: user.id,
        scenario: dto.scenario,
        difficulty: dto.difficulty,
        language,
        ...generated,
      })
    );
  }

  listSimulations(org: Organization, query: PaginateQuery) {
    return paginate(query, this.simulations, {
      sortableColumns: ['id', 'created_at'],
      defaultSortBy: [['id', 'DESC']],
      searchableColumns: ['scenario', 'subject'],
      where: { organization_id: org.id },
      maxLimit: 50,
    });
  }

  async getSimulation(org: Organization, id: number) {
    const simulation = await this.simulations.findOne({ where: { id, organization_id: org.id } });
    if (!simulation) throw new NotFoundException('Simulation not found');
    return simulation;
  }
}
