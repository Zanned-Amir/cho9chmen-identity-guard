import { Body, Controller, Get, Param, ParseIntPipe, Post } from '@nestjs/common';
import { Paginate, type PaginateQuery } from 'nestjs-paginate';
import { CurrentUser } from 'src/common/decorator/current-user.decorator';
import {
  CurrentOrganization,
  OrganizationPermissions,
} from 'src/modules/identity/organization/decorators/organization.decorators';
import type { Organization } from 'src/modules/identity/organization/entities/organization.entity';
import type { User } from 'src/modules/identity/users/entities/user.entity';
import { CreateSimulationDto } from './dto/simulation.dto';
import { SimulationsService } from './simulations.service';

/** AI-written phishing exercises for an organization's awareness training. */
@Controller('security/organization/simulations')
export class SimulationsController {
  constructor(private readonly simulations: SimulationsService) {}

  @OrganizationPermissions('organization_security:update')
  @Post()
  createSimulation(
    @CurrentUser() user: User,
    @CurrentOrganization() org: Organization,
    @Body() dto: CreateSimulationDto
  ) {
    return this.simulations.createSimulation(org, user, dto);
  }

  @OrganizationPermissions('organization_security:read')
  @Get()
  listSimulations(@CurrentOrganization() org: Organization, @Paginate() query: PaginateQuery) {
    return this.simulations.listSimulations(org, query);
  }

  @OrganizationPermissions('organization_security:read')
  @Get(':id')
  getSimulation(@CurrentOrganization() org: Organization, @Param('id', ParseIntPipe) id: number) {
    return this.simulations.getSimulation(org, id);
  }
}
