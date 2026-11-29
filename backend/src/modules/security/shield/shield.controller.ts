import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { Paginate, type PaginateQuery } from 'nestjs-paginate';
import { CurrentUser } from 'src/common/decorator/current-user.decorator';
import { IpAddress } from 'src/common/decorator/ip-address.decorator';
import { Permissions } from 'src/common/decorator/permissions.decorator';
import { Public } from 'src/common/decorator/public.decorator';
import { ACTION, RESSOURCE } from 'src/modules/identity/auth/types/auth.types';
import {
  CurrentOrganization,
  OrganizationPermissions,
} from 'src/modules/identity/organization/decorators/organization.decorators';
import type { Organization } from 'src/modules/identity/organization/entities/organization.entity';
import { AnalyzePageDto } from './dto/analyze-page.dto';
import { CheckPageDto } from './dto/check-page.dto';
import {
  ApproveGuardCompanyRequestDto,
  CreateGuardCompanyDto,
  CreateGuardCompanyRequestDto,
  RejectGuardCompanyRequestDto,
} from './dto/guard-company-request.dto';
import { ConfirmGuardFeedbackDto, CreateGuardFeedbackDto } from './dto/guard-feedback.dto';
import { UpdateGuardPricingDto } from './dto/guard-pricing.dto';
import {
  ApproveOrganizationLoginDomainsDto,
  ConnectOrganizationAiKeyDto,
  ConnectOrganizationAlertWebhookDto,
  CreateProtectedBrandDto,
  EnrollGuardDto,
  RecordGuardOverrideDto,
  SendEnrollmentCodeDto,
  SendMemberCodeDto,
  UpdateGuardPolicyDto,
  UpdateMemberMaxDevicesDto,
  UpdateOrganizationGuardSettingsDto,
  UpdateProtectedBrandDto,
} from './dto/shield-admin.dto';
import { GuardAlertService } from './guard-alert.service';
import { GuardCompanyRequestService } from './guard-company-request.service';
import { GuardConfigService } from './guard-config.service';
import { GuardEnrollmentService } from './guard-enrollment.service';
import { GuardFeedbackService } from './guard-feedback.service';
import { GuardMemberCodeService } from './guard-member-code.service';
import { GuardPricingService } from './guard-pricing.service';
import { GuardPushService } from './guard-push.service';
import { GuardStatsService } from './guard-stats.service';
import { ShieldService } from './shield.service';

/** Header the extension sends once it has joined a company. */
const ENROLLMENT_HEADER = 'x-guard-enrollment';
/** eval/ ablation (rules | ai | full); ignored unless GUARD_EVAL_MODE_ENABLED=true. */
const EVAL_MODE_HEADER = 'x-guard-eval-mode';

const days = (value?: string) => Math.min(90, Math.max(1, Number(value) || 30));
const months = (value?: string) => Math.min(12, Math.max(1, Number(value) || 6));

/** Called by the extension and the mobile app; no account needed. */
@Controller('security/shield')
export class ShieldController {
  constructor(
    private readonly shield: ShieldService,
    private readonly config: GuardConfigService,
    private readonly feedback: GuardFeedbackService,
    private readonly stats: GuardStatsService,
    private readonly companyRequests: GuardCompanyRequestService,
    private readonly pricing: GuardPricingService,
    private readonly memberCodes: GuardMemberCodeService
  ) {}

  /** Company pricing shown on the site and used by its estimator (edited in the backoffice). */
  @Public()
  @Get('pricing')
  getGuardPricing() {
    return this.pricing.getGuardPricing();
  }

  /** Public form: a company asks for an account; our team creates it from the backoffice. */
  @Public()
  @HttpCode(200)
  @Post('company-requests')
  createGuardCompanyRequest(@Body() dto: CreateGuardCompanyRequestDto, @IpAddress() ip: string) {
    return this.companyRequests.createGuardCompanyRequest(dto, ip);
  }

  /** "Continue anyway" tap: counted per company per day. No domain, no user. */
  @Public()
  @HttpCode(200)
  @Post('override')
  recordGuardOverride(
    @Body() _dto: RecordGuardOverrideDto,
    @IpAddress() ip: string,
    @Headers(ENROLLMENT_HEADER) enrollmentCode?: string
  ) {
    this.shield.enforceOverrideRateLimit(ip);
    const org = this.config.findOrganizationByEnrollmentCode(enrollmentCode);
    return this.stats.recordGuardOverride(org?.organization_id ?? null);
  }

  /** "Cho9chmen got this wrong": domain + verdict + choice only, counted per domain. */
  @Public()
  @HttpCode(200)
  @Post('feedback')
  createGuardFeedback(@Body() dto: CreateGuardFeedbackDto, @IpAddress() ip: string) {
    return this.feedback.createGuardFeedback(dto, ip);
  }

  @Public()
  @HttpCode(200)
  @Post('check-page')
  checkShieldPage(
    @Body() dto: CheckPageDto,
    @IpAddress() ip: string,
    @Headers(ENROLLMENT_HEADER) enrollmentCode?: string
  ) {
    return this.shield.checkShieldPage(dto, ip, enrollmentCode);
  }

  /** Unknown domain with a credential field: rules, then Claude (screenshot + visible text). */
  @Public()
  @HttpCode(200)
  @Post('analyze-page')
  analyzeShieldPage(
    @Body() dto: AnalyzePageDto,
    @IpAddress() ip: string,
    @Headers(ENROLLMENT_HEADER) enrollmentCode?: string,
    @Headers(EVAL_MODE_HEADER) evalMode?: string
  ) {
    const mode = this.shield.resolveGuardEvalMode(evalMode);
    return this.shield.analyzeShieldPage(dto, ip, enrollmentCode, mode);
  }

  @Public()
  @Get('brands')
  listPublicProtectedBrands() {
    return this.config.listPublicProtectedBrands();
  }

  @Public()
  @HttpCode(200)
  @Post('enroll')
  enrollGuard(@Body() dto: EnrollGuardDto, @Headers('user-agent') userAgent?: string) {
    // Personal codes only: each connected browser takes one of the member's device slots.
    return this.memberCodes.enrollGuardDevice(dto.code, dto.device_label, userAgent);
  }
}

/** Platform backoffice: brand registry, guard policy, aggregate counters. */
@Controller('security/shield/admin')
export class AdminShieldController {
  constructor(
    private readonly config: GuardConfigService,
    private readonly stats: GuardStatsService,
    private readonly feedback: GuardFeedbackService,
    private readonly companyRequests: GuardCompanyRequestService,
    private readonly pricing: GuardPricingService
  ) {}

  @Permissions([{ resource: RESSOURCE.security, actions: [ACTION.read] }])
  @Get('pricing')
  getGuardPricingForAdmin() {
    return this.pricing.getGuardPricing();
  }

  @Permissions([{ resource: RESSOURCE.security, actions: [ACTION.update] }])
  @Patch('pricing')
  updateGuardPricing(@Body() dto: UpdateGuardPricingDto) {
    return this.pricing.updateGuardPricing(dto);
  }

  @Permissions([{ resource: RESSOURCE.security, actions: [ACTION.read] }])
  @Get('company-requests')
  listGuardCompanyRequests(@Paginate() query: PaginateQuery) {
    return this.companyRequests.listGuardCompanyRequests(query);
  }

  /** Companies are created only here (never from the company console): contact becomes owner. */
  @Permissions([{ resource: RESSOURCE.security, actions: [ACTION.update] }])
  @Post('companies')
  createGuardCompanyFromBackoffice(@Body() dto: CreateGuardCompanyDto, @IpAddress() ip: string) {
    return this.companyRequests.createGuardCompanyFromBackoffice(dto, ip);
  }

  /** Creates the company (contact as owner) and emails a set-password link to a new contact. */
  @Permissions([{ resource: RESSOURCE.security, actions: [ACTION.update] }])
  @HttpCode(200)
  @Post('company-requests/:id/approve')
  approveGuardCompanyRequest(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ApproveGuardCompanyRequestDto,
    @IpAddress() ip: string
  ) {
    return this.companyRequests.approveGuardCompanyRequest(id, dto, ip);
  }

  @Permissions([{ resource: RESSOURCE.security, actions: [ACTION.update] }])
  @HttpCode(200)
  @Post('company-requests/:id/reject')
  rejectGuardCompanyRequest(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RejectGuardCompanyRequestDto
  ) {
    return this.companyRequests.rejectGuardCompanyRequest(id, dto.review_note);
  }

  @Permissions([{ resource: RESSOURCE.security, actions: [ACTION.read] }])
  @Get('feedback')
  listGuardFeedback(@Paginate() query: PaginateQuery) {
    return this.feedback.listGuardFeedback(query);
  }

  /** The team confirms a reported page is fake: it joins the blocklist (never published). */
  @Permissions([{ resource: RESSOURCE.security, actions: [ACTION.update] }])
  @HttpCode(200)
  @Post('feedback/:id/confirm')
  confirmGuardFeedback(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ConfirmGuardFeedbackDto
  ) {
    return this.feedback.confirmGuardFeedback(id, dto);
  }

  @Permissions([{ resource: RESSOURCE.security, actions: [ACTION.read] }])
  @Get('confirmed-fakes')
  listConfirmedFakeDomains(@Paginate() query: PaginateQuery) {
    return this.feedback.listConfirmedFakeDomains(query);
  }

  @Permissions([{ resource: RESSOURCE.security, actions: [ACTION.update] }])
  @Delete('confirmed-fakes/:id')
  deleteConfirmedFakeDomain(@Param('id', ParseIntPipe) id: number) {
    return this.feedback.deleteConfirmedFakeDomain(id);
  }

  /** Marks a report as reviewed (the counter is removed). */
  @Permissions([{ resource: RESSOURCE.security, actions: [ACTION.update] }])
  @Delete('feedback/:id')
  deleteGuardFeedback(@Param('id', ParseIntPipe) id: number) {
    return this.feedback.deleteGuardFeedback(id);
  }

  @Permissions([{ resource: RESSOURCE.security, actions: [ACTION.read] }])
  @Get('organizations')
  listOrganizationGuardSettings(@Paginate() query: PaginateQuery) {
    return this.config.listOrganizationGuardSettings(query);
  }

  /** Only approved company login domains join the shared registry. */
  @Permissions([{ resource: RESSOURCE.security, actions: [ACTION.update] }])
  @Put('organizations/:id/approved-domains')
  approveOrganizationLoginDomains(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ApproveOrganizationLoginDomainsDto
  ) {
    return this.config.approveOrganizationLoginDomains(id, dto.approved_login_domains);
  }

  @Permissions([{ resource: RESSOURCE.security, actions: [ACTION.read] }])
  @Get('brands')
  listProtectedBrands(@Paginate() query: PaginateQuery) {
    return this.config.listProtectedBrands(query);
  }

  @Permissions([{ resource: RESSOURCE.security, actions: [ACTION.read] }])
  @Get('brands/:id')
  getProtectedBrand(@Param('id', ParseIntPipe) id: number) {
    return this.config.getProtectedBrand(id);
  }

  @Permissions([{ resource: RESSOURCE.security, actions: [ACTION.update] }])
  @Post('brands')
  createProtectedBrand(@Body() dto: CreateProtectedBrandDto) {
    return this.config.createProtectedBrand(dto);
  }

  @Permissions([{ resource: RESSOURCE.security, actions: [ACTION.update] }])
  @Patch('brands/:id')
  updateProtectedBrand(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateProtectedBrandDto
  ) {
    return this.config.updateProtectedBrand(id, dto);
  }

  @Permissions([{ resource: RESSOURCE.security, actions: [ACTION.manage] }])
  @Delete('brands/:id')
  deleteProtectedBrand(@Param('id', ParseIntPipe) id: number) {
    return this.config.deleteProtectedBrand(id);
  }

  @Permissions([{ resource: RESSOURCE.security, actions: [ACTION.read] }])
  @Get('policy')
  getGuardPolicy() {
    return this.config.getGuardPolicy();
  }

  @Permissions([{ resource: RESSOURCE.security, actions: [ACTION.update] }])
  @Patch('policy')
  updateGuardPolicy(@Body() dto: UpdateGuardPolicyDto) {
    return this.config.updateGuardPolicy(dto);
  }

  @Permissions([{ resource: RESSOURCE.security, actions: [ACTION.read] }])
  @Get('stats')
  getGuardStats(@Query('days') value?: string) {
    return this.stats.getGuardStats({}, days(value));
  }

  @Permissions([{ resource: RESSOURCE.security, actions: [ACTION.read] }])
  @Get('reports/monthly')
  getGuardMonthlyReport(@Query('months') value?: string) {
    return this.stats.getGuardMonthlyReport({}, months(value));
  }
}

/** Enterprise console for the current organization (x-organization-id). */
@Controller('security/shield/organization')
export class OrganizationShieldController {
  constructor(
    private readonly config: GuardConfigService,
    private readonly stats: GuardStatsService,
    private readonly alerts: GuardAlertService,
    private readonly pushNotices: GuardPushService,
    private readonly enrollment: GuardEnrollmentService,
    private readonly memberCodes: GuardMemberCodeService
  ) {}

  /** Members, their personal code, device limit and connected devices (no browsing data). */
  @OrganizationPermissions('organization_security:read')
  @Get('member-codes')
  listMemberCodes(@CurrentOrganization() org: Organization) {
    return this.memberCodes.listMemberCodes(org);
  }
  @OrganizationPermissions('organization_security:read')
  @Get('member-codes/:userId')
  getMemberDetail(
    @CurrentOrganization() org: Organization,
    @Param('userId', ParseIntPipe) userId: number
  ) {
    return this.memberCodes.getMemberDetail(org, userId);
  }

  @OrganizationPermissions('organization_security:update')
  @Patch('member-codes/:userId')
  updateMemberMaxDevices(
    @CurrentOrganization() org: Organization,
    @Param('userId', ParseIntPipe) userId: number,
    @Body() dto: UpdateMemberMaxDevicesDto
  ) {
    return this.memberCodes.updateMemberMaxDevices(org, userId, dto.max_devices);
  }

  @OrganizationPermissions('organization_security:update')
  @HttpCode(200)
  @Post('member-codes/:userId/rotate')
  rotateMemberCode(
    @CurrentOrganization() org: Organization,
    @Param('userId', ParseIntPipe) userId: number
  ) {
    return this.memberCodes.rotateMemberCode(org, userId);
  }

  @OrganizationPermissions('organization_security:update')
  @HttpCode(200)
  @Post('member-codes/send')
  sendMemberCode(@CurrentOrganization() org: Organization, @Body() dto: SendMemberCodeDto) {
    return this.memberCodes.sendMemberCode(org, dto.user_id);
  }

  @OrganizationPermissions('organization_security:update')
  @Delete('devices/:id')
  revokeGuardDevice(
    @CurrentOrganization() org: Organization,
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.memberCodes.revokeGuardDevice(org, id);
  }

  /** The signed-in member's own code (mobile app). */
  @OrganizationPermissions('organization:read')
  @Get('my-code')
  getMyMemberCode(@CurrentOrganization() org: Organization, @CurrentUser() user: { id: number }) {
    return this.memberCodes.getMyMemberCode(org, user.id);
  }

  @OrganizationPermissions('organization_security:read')
  @Get('settings')
  getOrganizationGuardSettings(@CurrentOrganization() org: Organization) {
    return this.config.getOrganizationGuardSettings(org);
  }

  @OrganizationPermissions('organization_security:update')
  @Patch('settings')
  async updateOrganizationGuardSettings(
    @CurrentOrganization() org: Organization,
    @Body() dto: UpdateOrganizationGuardSettingsDto
  ) {
    const before = (await this.config.getOrganizationGuardSettings(org)).mode;
    const saved = await this.config.updateOrganizationGuardSettings(org, dto);
    await this.pushNotices.notifyCompanyModeChange(org, before, saved.mode);
    return saved;
  }

  /** Enrolled phones that receive company notices (a count, never the devices). */
  @OrganizationPermissions('organization_security:read')
  @Get('push')
  countOrganizationPushDevices(@CurrentOrganization() org: Organization) {
    return this.pushNotices.countOrganizationPushDevices(org);
  }

  @OrganizationPermissions('organization_security:update')
  @HttpCode(200)
  @Post('push/test')
  sendTestCompanyPush(@CurrentOrganization() org: Organization) {
    return this.pushNotices.sendTestCompanyPush(org);
  }

  /** Bring your own Anthropic key: checked, stored encrypted, never returned. */
  @OrganizationPermissions('organization_security:update')
  @Put('ai-key')
  connectOrganizationAiKey(
    @CurrentOrganization() org: Organization,
    @Body() dto: ConnectOrganizationAiKeyDto
  ) {
    return this.config.connectOrganizationAiKey(org, dto);
  }

  @OrganizationPermissions('organization_security:update')
  @Delete('ai-key')
  disconnectOrganizationAiKey(@CurrentOrganization() org: Organization) {
    return this.config.disconnectOrganizationAiKey(org);
  }

  /** Slack / Teams webhook for imitation alerts: stored encrypted, never returned. */
  @OrganizationPermissions('organization_security:update')
  @Put('alert-webhook')
  connectOrganizationAlertWebhook(
    @CurrentOrganization() org: Organization,
    @Body() dto: ConnectOrganizationAlertWebhookDto
  ) {
    return this.alerts.connectOrganizationAlertWebhook(org, dto.url);
  }

  @OrganizationPermissions('organization_security:update')
  @Delete('alert-webhook')
  disconnectOrganizationAlertWebhook(@CurrentOrganization() org: Organization) {
    return this.alerts.disconnectOrganizationAlertWebhook(org);
  }

  @OrganizationPermissions('organization_security:read')
  @Get('imitations')
  listRecentCompanyImitations(@CurrentOrganization() org: Organization) {
    return this.alerts.listRecentCompanyImitations(org.id);
  }

  @OrganizationPermissions('organization_security:update')
  @HttpCode(200)
  @Post('alerts/test')
  sendTestCompanyAlert(@CurrentOrganization() org: Organization) {
    return this.alerts.sendTestCompanyAlert(org);
  }

  @OrganizationPermissions('organization_security:update')
  @Post('enrollment-code')
  regenerateEnrollmentCode(@CurrentOrganization() org: Organization) {
    return this.config.regenerateEnrollmentCode(org);
  }

  /** Emails the enrollment code to one member (body.user_id) or to every active member. */
  @OrganizationPermissions('organization_security:update')
  @HttpCode(200)
  @Post('enrollment-code/send')
  sendEnrollmentCode(@CurrentOrganization() org: Organization, @Body() dto: SendEnrollmentCodeDto) {
    return this.memberCodes.sendMemberCode(org, dto.user_id);
  }

  @OrganizationPermissions('organization_security:read')
  @Get('stats')
  getOrganizationGuardStats(
    @CurrentOrganization() org: Organization,
    @Query('days') value?: string
  ) {
    return this.stats.getGuardStats({ organization_id: org.id }, days(value));
  }

  @OrganizationPermissions('organization_security:read')
  @Get('reports/monthly')
  getOrganizationGuardMonthlyReport(
    @CurrentOrganization() org: Organization,
    @Query('months') value?: string
  ) {
    return this.stats.getGuardMonthlyReport({ organization_id: org.id }, months(value));
  }
}
