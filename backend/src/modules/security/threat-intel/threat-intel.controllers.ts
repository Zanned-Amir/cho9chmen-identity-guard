import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { Paginate, type PaginateQuery } from 'nestjs-paginate';
import { Permissions } from 'src/common/decorator/permissions.decorator';
import { ACTION, RESSOURCE } from 'src/modules/identity/auth/types/auth.types';
import { CheckIndicatorDto, ConfirmIndicatorDto } from '../scans/dto/scan.dto';
import { ThreatIntelService } from './threat-intel.service';

/** Lets any signed-in user check a link or number against the community feed. */
@Controller('security/threat-intel')
export class ThreatIntelController {
  constructor(private readonly threatIntel: ThreatIntelService) {}

  @Permissions([{ resource: RESSOURCE.scan, actions: [ACTION.read] }])
  @Post('check')
  checkThreatIndicator(@Body() dto: CheckIndicatorDto) {
    return this.threatIntel.checkThreatIndicator(dto.value);
  }
}

/** Backoffice moderation of the community threat feed. */
@Controller('security/admin/threat-intel')
export class AdminThreatIntelController {
  constructor(private readonly threatIntel: ThreatIntelService) {}

  @Permissions([{ resource: RESSOURCE.security, actions: [ACTION.read] }])
  @Get()
  listThreatIndicators(@Paginate() query: PaginateQuery) {
    return this.threatIntel.listThreatIndicators(query);
  }

  @Permissions([{ resource: RESSOURCE.security, actions: [ACTION.update] }])
  @Patch(':id')
  confirmThreatIndicator(@Param('id', ParseIntPipe) id: number, @Body() dto: ConfirmIndicatorDto) {
    return this.threatIntel.confirmThreatIndicator(id, dto.confirmed);
  }
}
