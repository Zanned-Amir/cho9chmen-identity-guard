import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { Paginate, type PaginateQuery } from 'nestjs-paginate';
import { AuditLog } from 'src/common/decorator/audit-log.decorator';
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
  AgentReplyDto,
  AgentUpdateTicketDto,
  AssignTicketDto,
  ChangeStatusDto,
  CreateTicketDto,
  CreateTicketForCustomerDto,
  EscalateTicketDto,
  MergeTicketsDto,
  ReopenDto,
  ReplyDto,
  SlaPolicyDto,
  TagDto,
  UpdateSlaPolicyDto,
} from './dto/helpdesk.dto';
import { SlaPolicy } from './entities/sla-policy.entity';
import { TicketTag } from './entities/ticket-tag.entity';
import { Ticket } from './entities/ticket.entity';
import { Caller, type HelpdeskCaller } from './helpdesk-access';
import { HelpdeskConfigService } from './helpdesk-config.service';
import { MAX_ATTACHMENTS } from './helpdesk.types';
import { type Requester, TicketsService } from './tickets.service';

/** Screenshots: images only (FilesService validates the bytes too), 5 MB each. */
const Attachments = () =>
  UseInterceptors(
    FilesInterceptor('files', MAX_ATTACHMENTS, {
      fileFilter: filterImage,
      limits: { fileSize: 5 * 1024 * 1024 },
    })
  );

const personal = (user: User): Requester => ({ user, organization_id: null });

/** A signed-in customer's own (personal) tickets. */
@Controller('helpdesk/tickets')
export class CustomerTicketsController {
  constructor(private readonly tickets: TicketsService) {}

  /** multipart/form-data: the fields below + up to 5 images as `files`. */
  @Permissions([{ resource: RESSOURCE.ticket, actions: [ACTION.create] }])
  @Attachments()
  @Post()
  create(
    @CurrentUser() user: User,
    @Body() dto: CreateTicketDto,
    @UploadedFiles() files: Express.Multer.File[] = []
  ) {
    return this.tickets.createByCustomer(personal(user), dto, files);
  }

  @Permissions([{ resource: RESSOURCE.ticket, actions: [ACTION.read] }])
  @Get()
  list(@CurrentUser() user: User, @Paginate() query: PaginateQuery) {
    return this.tickets.listForCustomer(personal(user), query);
  }

  @Permissions([{ resource: RESSOURCE.ticket, actions: [ACTION.read] }])
  @Get(':id')
  get(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number) {
    return this.tickets.getForCustomer(personal(user), id);
  }

  @Permissions([{ resource: RESSOURCE.ticket, actions: [ACTION.read] }])
  @Get(':id/messages')
  messages(
    @CurrentUser() user: User,
    @Param('id', ParseIntPipe) id: number,
    @Paginate() query: PaginateQuery
  ) {
    return this.tickets.messagesForCustomer(personal(user), id, query);
  }

  @Permissions([{ resource: RESSOURCE.ticket, actions: [ACTION.update] }])
  @Attachments()
  @Post(':id/messages')
  reply(
    @CurrentUser() user: User,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReplyDto,
    @UploadedFiles() files: Express.Multer.File[] = []
  ) {
    return this.tickets.replyAsCustomer(personal(user), id, dto, files);
  }

  @Permissions([{ resource: RESSOURCE.ticket, actions: [ACTION.update] }])
  @Patch(':id/messages/:message_id')
  editMessage(
    @CurrentUser() user: User,
    @Param('id', ParseIntPipe) id: number,
    @Param('message_id', ParseIntPipe) message_id: number,
    @Body() dto: ReplyDto
  ) {
    return this.tickets.editCustomerMessage(personal(user), id, message_id, dto.body);
  }

  @Permissions([{ resource: RESSOURCE.ticket, actions: [ACTION.update] }])
  @Post(':id/reopen')
  reopen(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number, @Body() dto: ReopenDto) {
    return this.tickets.reopenAsCustomer(personal(user), id, dto.reason);
  }

  @Permissions([{ resource: RESSOURCE.ticket, actions: [ACTION.update] }])
  @Post(':id/close')
  close(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number) {
    return this.tickets.closeAsCustomer(personal(user), id);
  }
}

const forOrg = (user: User, organization: Organization): Requester => ({
  user,
  organization_id: organization.id,
});

/**
 * The current organization's tickets (x-organization-id). Members with
 * organization_support:read see all of them; :create opens, replies,
 * reopens and closes.
 */
@Controller('helpdesk/organization/tickets')
export class OrganizationTicketsController {
  constructor(private readonly tickets: TicketsService) {}

  @OrganizationPermissions('organization_support:create')
  @Attachments()
  @Post()
  create(
    @CurrentUser() user: User,
    @CurrentOrganization() org: Organization,
    @Body() dto: CreateTicketDto,
    @UploadedFiles() files: Express.Multer.File[] = []
  ) {
    return this.tickets.createByCustomer(forOrg(user, org), dto, files);
  }

  @OrganizationPermissions('organization_support:read')
  @Get()
  list(
    @CurrentUser() user: User,
    @CurrentOrganization() org: Organization,
    @Paginate() query: PaginateQuery
  ) {
    return this.tickets.listForCustomer(forOrg(user, org), query);
  }

  @OrganizationPermissions('organization_support:read')
  @Get(':id')
  get(
    @CurrentUser() user: User,
    @CurrentOrganization() org: Organization,
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.tickets.getForCustomer(forOrg(user, org), id);
  }

  @OrganizationPermissions('organization_support:read')
  @Get(':id/messages')
  messages(
    @CurrentUser() user: User,
    @CurrentOrganization() org: Organization,
    @Param('id', ParseIntPipe) id: number,
    @Paginate() query: PaginateQuery
  ) {
    return this.tickets.messagesForCustomer(forOrg(user, org), id, query);
  }

  @OrganizationPermissions('organization_support:create')
  @Attachments()
  @Post(':id/messages')
  reply(
    @CurrentUser() user: User,
    @CurrentOrganization() org: Organization,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReplyDto,
    @UploadedFiles() files: Express.Multer.File[] = []
  ) {
    return this.tickets.replyAsCustomer(forOrg(user, org), id, dto, files);
  }

  @OrganizationPermissions('organization_support:create')
  @Patch(':id/messages/:message_id')
  editMessage(
    @CurrentUser() user: User,
    @CurrentOrganization() org: Organization,
    @Param('id', ParseIntPipe) id: number,
    @Param('message_id', ParseIntPipe) message_id: number,
    @Body() dto: ReplyDto
  ) {
    return this.tickets.editCustomerMessage(forOrg(user, org), id, message_id, dto.body);
  }

  @OrganizationPermissions('organization_support:create')
  @Post(':id/reopen')
  reopen(
    @CurrentUser() user: User,
    @CurrentOrganization() org: Organization,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReopenDto
  ) {
    return this.tickets.reopenAsCustomer(forOrg(user, org), id, dto.reason);
  }

  @OrganizationPermissions('organization_support:create')
  @Post(':id/close')
  close(
    @CurrentUser() user: User,
    @CurrentOrganization() org: Organization,
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.tickets.closeAsCustomer(forOrg(user, org), id);
  }
}

const AGENT_READ = [{ resource: RESSOURCE.helpdesk, actions: [ACTION.read] }];
const AGENT_WRITE = [{ resource: RESSOURCE.helpdesk, actions: [ACTION.update] }];

/**
 * Support staff. Agents see their teams' tickets and work the ones
 * assigned to them; team leads manage their team's; `helpdesk:manage`
 * lifts every restriction.
 */
@Controller('helpdesk/agent')
export class AgentTicketsController {
  constructor(private readonly tickets: TicketsService) {}

  /** Unassigned tickets of my teams, most urgent deadline first. */
  @Permissions(AGENT_READ)
  @Get('queue')
  queue(@Caller() caller: HelpdeskCaller, @Paginate() query: PaginateQuery) {
    return this.tickets.queue(caller, query);
  }

  @Permissions(AGENT_READ)
  @Get('tickets')
  list(@Caller() caller: HelpdeskCaller, @Paginate() query: PaginateQuery) {
    return this.tickets.listForAgent(caller, query);
  }

  @Permissions(AGENT_WRITE)
  @Attachments()
  @Post('tickets')
  createForCustomer(
    @Caller() caller: HelpdeskCaller,
    @Body() dto: CreateTicketForCustomerDto,
    @UploadedFiles() files: Express.Multer.File[] = []
  ) {
    return this.tickets.createForCustomer(caller, dto, files);
  }

  @Permissions(AGENT_READ)
  @Get('tickets/:id')
  get(@Caller() caller: HelpdeskCaller, @Param('id', ParseIntPipe) id: number) {
    return this.tickets.getForAgent(caller, id);
  }

  @Permissions(AGENT_READ)
  @Get('tickets/:id/messages')
  messages(
    @Caller() caller: HelpdeskCaller,
    @Param('id', ParseIntPipe) id: number,
    @Paginate() query: PaginateQuery
  ) {
    return this.tickets.messagesForAgent(caller, id, query);
  }

  @Permissions(AGENT_READ)
  @Get('tickets/:id/events')
  events(
    @Caller() caller: HelpdeskCaller,
    @Param('id', ParseIntPipe) id: number,
    @Paginate() query: PaginateQuery
  ) {
    return this.tickets.events(caller, id, query);
  }

  @Permissions(AGENT_WRITE)
  @Post('tickets/:id/pick')
  pick(@Caller() caller: HelpdeskCaller, @Param('id', ParseIntPipe) id: number) {
    return this.tickets.pick(caller, id);
  }

  @Permissions(AGENT_WRITE)
  @Post('tickets/:id/release')
  release(
    @Caller() caller: HelpdeskCaller,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReopenDto
  ) {
    return this.tickets.release(caller, id, dto.reason);
  }

  /** Public reply or internal note (`is_internal`), optionally changing status. */
  @Permissions(AGENT_WRITE)
  @Attachments()
  @Post('tickets/:id/messages')
  reply(
    @Caller() caller: HelpdeskCaller,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AgentReplyDto,
    @UploadedFiles() files: Express.Multer.File[] = []
  ) {
    return this.tickets.replyAsAgent(caller, id, dto, files);
  }

  @Permissions(AGENT_WRITE)
  @Patch('tickets/:id/messages/:message_id')
  editMessage(
    @Caller() caller: HelpdeskCaller,
    @Param('id', ParseIntPipe) id: number,
    @Param('message_id', ParseIntPipe) message_id: number,
    @Body() dto: ReplyDto
  ) {
    return this.tickets.editMessage(caller.user, id, message_id, dto.body, true);
  }

  @Permissions(AGENT_WRITE)
  @Patch('tickets/:id/status')
  changeStatus(
    @Caller() caller: HelpdeskCaller,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ChangeStatusDto
  ) {
    return this.tickets.changeStatus(caller, id, dto);
  }

  @Permissions(AGENT_WRITE)
  @Patch('tickets/:id')
  update(
    @Caller() caller: HelpdeskCaller,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AgentUpdateTicketDto
  ) {
    return this.tickets.updateAsAgent(caller, id, dto);
  }

  @Permissions(AGENT_WRITE)
  @Post('tickets/:id/escalate')
  escalate(
    @Caller() caller: HelpdeskCaller,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: EscalateTicketDto
  ) {
    return this.tickets.escalate(caller, id, dto);
  }

  /** Team leads (within their team) and managers. */
  @AuditLog({
    action: 'resource_update',
    target: 'ticket',
    message: 'ticket_assigned',
    entity: Ticket,
    track: ['assignee_id', 'team_id'],
  })
  @Permissions(AGENT_WRITE)
  @Post('tickets/:id/assign')
  assign(
    @Caller() caller: HelpdeskCaller,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AssignTicketDto
  ) {
    return this.tickets.assign(caller, id, dto);
  }
}

const MANAGE = [
  { resource: RESSOURCE.helpdesk, actions: [ACTION.manage] },
  { resource: RESSOURCE.admin, actions: [ACTION.update] },
];

/** Support managers: merging, dashboard, tags and SLA policies. */
@Controller('admin/helpdesk')
export class AdminHelpdeskController {
  constructor(
    private readonly tickets: TicketsService,
    private readonly config: HelpdeskConfigService
  ) {}

  @Permissions([{ resource: RESSOURCE.helpdesk, actions: [ACTION.read] }])
  @Get('stats')
  stats() {
    return this.tickets.stats();
  }

  @AuditLog({
    action: 'resource_update',
    target: 'ticket',
    message: 'tickets_merged',
    idBodyField: 'target_ticket_id',
    entity: Ticket,
  })
  @Permissions(MANAGE)
  @Post('tickets/merge')
  merge(@CurrentUser() user: User, @Body() dto: MergeTicketsDto) {
    return this.tickets.merge({ user, is_manager: true }, dto);
  }

  @Permissions([{ resource: RESSOURCE.helpdesk, actions: [ACTION.read] }])
  @Get('tags')
  tags() {
    return this.config.listTags();
  }

  @AuditLog({ action: 'resource_create', target: 'ticket_tag', idParam: false })
  @Permissions(MANAGE)
  @Post('tags')
  createTag(@Body() dto: TagDto) {
    return this.config.createTag(dto);
  }

  @AuditLog({
    action: 'resource_update',
    target: 'ticket_tag',
    entity: TicketTag,
    track: ['name', 'color'],
  })
  @Permissions(MANAGE)
  @Patch('tags/:id')
  updateTag(@Param('id', ParseIntPipe) id: number, @Body() dto: TagDto) {
    return this.config.updateTag(id, dto);
  }

  @AuditLog({
    action: 'resource_delete',
    target: 'ticket_tag',
    message: 'deleted_permanently',
    entity: TicketTag,
  })
  @Permissions(MANAGE)
  @Delete('tags/:id')
  deleteTag(@Param('id', ParseIntPipe) id: number) {
    return this.config.deleteTag(id);
  }

  @Permissions([{ resource: RESSOURCE.helpdesk, actions: [ACTION.read] }])
  @Get('sla-policies')
  policies() {
    return this.config.listPolicies();
  }

  @AuditLog({ action: 'resource_create', target: 'sla_policy', idParam: false })
  @Permissions(MANAGE)
  @Post('sla-policies')
  createPolicy(@Body() dto: SlaPolicyDto) {
    return this.config.createPolicy(dto);
  }

  @AuditLog({
    action: 'resource_update',
    target: 'sla_policy',
    entity: SlaPolicy,
    track: ['first_response_minutes', 'resolution_minutes', 'is_active', 'priority', 'team_id'],
  })
  @Permissions(MANAGE)
  @Patch('sla-policies/:id')
  updatePolicy(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateSlaPolicyDto) {
    return this.config.updatePolicy(id, dto);
  }

  @AuditLog({
    action: 'resource_delete',
    target: 'sla_policy',
    message: 'deleted_permanently',
    entity: SlaPolicy,
  })
  @Permissions(MANAGE)
  @Delete('sla-policies/:id')
  deletePolicy(@Param('id', ParseIntPipe) id: number) {
    return this.config.deletePolicy(id);
  }
}
