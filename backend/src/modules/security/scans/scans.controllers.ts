import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Paginate, type PaginateQuery } from 'nestjs-paginate';
import { CurrentUser } from 'src/common/decorator/current-user.decorator';
import { Permissions } from 'src/common/decorator/permissions.decorator';
import { filterImage } from 'src/common/utils/file.utils';
import { ACTION, RESSOURCE } from 'src/modules/identity/auth/types/auth.types';
import {
  CurrentOrganization,
  OrganizationPermissions,
} from 'src/modules/identity/organization/decorators/organization.decorators';
import type { Organization } from 'src/modules/identity/organization/entities/organization.entity';
import type { User } from 'src/modules/identity/users/entities/user.entity';
import {
  ApiKeyAuth,
  ApiKeyPermissions,
} from 'src/modules/platform/api-access/decorators/api-key-permissions.decorator';
import { CurrentApiKey } from 'src/modules/platform/api-access/decorators/current-api-key.decorator';
import type { ApiKey } from 'src/modules/platform/api-access/entities/api-key.entity';
import { API_KEY_RESOURCE } from 'src/modules/platform/api-access/types/api-key.types';
import { SCAN_SOURCE } from '../security.types';
import { CreateImageScanDto, CreateScanDto, ScanFeedbackDto } from './dto/scan.dto';
import { type ScanInput, type ScanOwner, ScansService } from './scans.service';

const Screenshot = () =>
  UseInterceptors(
    FileInterceptor('file', { fileFilter: filterImage, limits: { fileSize: 5 * 1024 * 1024 } })
  );

const MEDIA_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] as const;

function toImageInput(file: Express.Multer.File | undefined, dto: CreateImageScanDto): ScanInput {
  if (!file) throw new BadRequestException('Attach a screenshot as `file`');
  const media_type = (MEDIA_TYPES as readonly string[]).includes(file.mimetype)
    ? (file.mimetype as (typeof MEDIA_TYPES)[number])
    : 'image/png';
  return {
    content: null,
    image: { data: file.buffer.toString('base64'), media_type },
    channel: dto.channel,
    sender: dto.sender,
    language: dto.language,
  };
}

const personal = (user: User): ScanOwner => ({
  source: SCAN_SOURCE.PERSONAL,
  user_id: user.id,
  organization_id: null,
});
const forOrg = (user: User, org: Organization): ScanOwner => ({
  source: SCAN_SOURCE.ORGANIZATION,
  user_id: user.id,
  organization_id: org.id,
});

/** A signed-in person's own scans (mobile app). */
@Controller('security/scans')
export class PersonalScansController {
  constructor(private readonly scans: ScansService) {}

  @Permissions([{ resource: RESSOURCE.scan, actions: [ACTION.create] }])
  @Post()
  createScan(@CurrentUser() user: User, @Body() dto: CreateScanDto) {
    return this.scans.createScan(personal(user), dto);
  }

  /** multipart/form-data: `file` (screenshot, 5 MB max) + optional fields. */
  @Permissions([{ resource: RESSOURCE.scan, actions: [ACTION.create] }])
  @Screenshot()
  @Post('image')
  createImageScan(
    @CurrentUser() user: User,
    @Body() dto: CreateImageScanDto,
    @UploadedFile() file?: Express.Multer.File
  ) {
    return this.scans.createScan(personal(user), toImageInput(file, dto));
  }

  @Permissions([{ resource: RESSOURCE.scan, actions: [ACTION.read] }])
  @Get()
  listScans(@CurrentUser() user: User, @Paginate() query: PaginateQuery) {
    return this.scans.listScans(personal(user), query);
  }

  @Permissions([{ resource: RESSOURCE.scan, actions: [ACTION.read] }])
  @Get('stats')
  getScanStats(@CurrentUser() user: User, @Query('days') days?: string) {
    return this.scans.getScanStats({ user_id: user.id }, Number(days) || 30);
  }

  @Permissions([{ resource: RESSOURCE.scan, actions: [ACTION.read] }])
  @Get(':id')
  getScan(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number) {
    return this.scans.getScan(personal(user), id);
  }

  @Permissions([{ resource: RESSOURCE.scan, actions: [ACTION.update] }])
  @Post(':id/report')
  reportScan(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number) {
    return this.scans.reportScan(personal(user), id);
  }

  @Permissions([{ resource: RESSOURCE.scan, actions: [ACTION.update] }])
  @Post(':id/feedback')
  updateScanFeedback(
    @CurrentUser() user: User,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ScanFeedbackDto
  ) {
    return this.scans.updateScanFeedback(personal(user), id, dto.feedback);
  }
}

/** The current organization's shared scans and dashboard (x-organization-id). */
@Controller('security/organization/scans')
export class OrganizationScansController {
  constructor(private readonly scans: ScansService) {}

  @OrganizationPermissions('organization_security:create')
  @Post()
  createScan(
    @CurrentUser() user: User,
    @CurrentOrganization() org: Organization,
    @Body() dto: CreateScanDto
  ) {
    return this.scans.createScan(forOrg(user, org), dto);
  }

  @OrganizationPermissions('organization_security:create')
  @Screenshot()
  @Post('image')
  createImageScan(
    @CurrentUser() user: User,
    @CurrentOrganization() org: Organization,
    @Body() dto: CreateImageScanDto,
    @UploadedFile() file?: Express.Multer.File
  ) {
    return this.scans.createScan(forOrg(user, org), toImageInput(file, dto));
  }

  @OrganizationPermissions('organization_security:read')
  @Get()
  listScans(
    @CurrentUser() user: User,
    @CurrentOrganization() org: Organization,
    @Paginate() query: PaginateQuery
  ) {
    return this.scans.listScans(forOrg(user, org), query);
  }

  @OrganizationPermissions('organization_security:read')
  @Get('stats')
  getScanStats(@CurrentOrganization() org: Organization, @Query('days') days?: string) {
    return this.scans.getScanStats({ organization_id: org.id }, Number(days) || 30);
  }

  @OrganizationPermissions('organization_security:read')
  @Get(':id')
  getScan(
    @CurrentUser() user: User,
    @CurrentOrganization() org: Organization,
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.scans.getScan(forOrg(user, org), id);
  }

  @OrganizationPermissions('organization_security:create')
  @Post(':id/report')
  reportScan(
    @CurrentUser() user: User,
    @CurrentOrganization() org: Organization,
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.scans.reportScan(forOrg(user, org), id);
  }
}

/** Backoffice: every scan on the platform and global analytics. */
@Controller('security/admin/scans')
export class AdminScansController {
  constructor(private readonly scans: ScansService) {}

  @Permissions([{ resource: RESSOURCE.security, actions: [ACTION.read] }])
  @Get()
  listScans(@Paginate() query: PaginateQuery) {
    return this.scans.listScans(null, query);
  }

  @Permissions([{ resource: RESSOURCE.security, actions: [ACTION.read] }])
  @Get('stats')
  getScanStats(@Query('days') days?: string) {
    return this.scans.getScanStats({}, Number(days) || 30);
  }

  @Permissions([{ resource: RESSOURCE.security, actions: [ACTION.read] }])
  @Get(':id')
  getScan(@Param('id', ParseIntPipe) id: number) {
    return this.scans.getScan(null, id);
  }
}

/** Partner API: banks, telcos and email gateways scanning on behalf of their users. */
@ApiKeyAuth()
@Controller('external/v1/scans')
export class ExternalScansController {
  constructor(private readonly scans: ScansService) {}

  @ApiKeyPermissions([{ resource: API_KEY_RESOURCE.scan, actions: [ACTION.create] }])
  @Post()
  createScan(@CurrentApiKey() apiKey: ApiKey, @Body() dto: CreateScanDto) {
    return this.scans.createScan(
      {
        source: SCAN_SOURCE.API,
        user_id: null,
        organization_id: null,
        api_key_id: String(apiKey.id),
      },
      dto
    );
  }

  @ApiKeyPermissions([{ resource: API_KEY_RESOURCE.scan, actions: [ACTION.read] }])
  @Get(':id')
  getScan(@CurrentApiKey() apiKey: ApiKey, @Param('id', ParseIntPipe) id: number) {
    return this.scans.getScan(
      {
        source: SCAN_SOURCE.API,
        user_id: null,
        organization_id: null,
        api_key_id: String(apiKey.id),
      },
      id
    );
  }
}
