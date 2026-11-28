import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { Paginate, type PaginateQuery } from 'nestjs-paginate';
import { AuditLog } from 'src/common/decorator/audit-log.decorator';
import { Permissions } from 'src/common/decorator/permissions.decorator';
import { ACTION, RESSOURCE } from 'src/modules/identity/auth/types/auth.types';
import { CreateInvoiceDto, CreatePlanDto, RefundDto, UpdatePlanDto } from './billing.dto';
import { Invoice } from './invoices/invoice.entity';
import { InvoicesService } from './invoices/invoices.service';
import { Payment } from './payments/entities/payment.entity';
import { PaymentsService } from './payments/payments.service';
import { Plan } from './subscriptions/entities/plan.entity';
import { Subscription } from './subscriptions/entities/subscription.entity';
import { PlansService } from './subscriptions/plans.service';
import { SubscriptionsService } from './subscriptions/subscriptions.service';

const READ = [
  { resource: RESSOURCE.billing, actions: [ACTION.read] },
  { resource: RESSOURCE.admin, actions: [ACTION.read] },
];
const WRITE = [
  { resource: RESSOURCE.billing, actions: [ACTION.update] },
  { resource: RESSOURCE.admin, actions: [ACTION.update] },
];

/** Backoffice billing; every change lands in the Journal d'activité. */
@Controller('admin/billing')
export class AdminBillingController {
  constructor(
    private readonly invoicesService: InvoicesService,
    private readonly paymentsService: PaymentsService,
    private readonly plansService: PlansService,
    private readonly subscriptionsService: SubscriptionsService
  ) {}

  // ─── Invoices ────────────────────────────────────────────────────────

  @Permissions(READ)
  @Get('invoices')
  getInvoices(@Paginate() query: PaginateQuery) {
    return this.invoicesService.list(query);
  }

  @Permissions(READ)
  @Get('invoices/:id')
  getInvoice(@Param('id', ParseIntPipe) id: number) {
    return this.invoicesService.get(id);
  }

  /** A one-off invoice for a user or an organization. */
  @AuditLog({ action: 'resource_create', target: 'invoice', idParam: false })
  @Permissions(WRITE)
  @Post('invoices')
  async createInvoice(@Body() dto: CreateInvoiceDto) {
    const payer = { type: dto.payer_type, id: dto.payer_id };
    await this.invoicesService.assertPayerExists(payer);
    return this.invoicesService.createOneOff({ ...dto, payer });
  }

  @AuditLog({
    action: 'resource_update',
    target: 'invoice',
    message: 'invoice_issued',
    entity: Invoice,
    track: ['status', 'number'],
  })
  @Permissions(WRITE)
  @Post('invoices/:id/issue')
  issueInvoice(@Param('id', ParseIntPipe) id: number) {
    return this.invoicesService.issue(id);
  }

  @AuditLog({
    action: 'resource_update',
    target: 'invoice',
    message: 'invoice_voided',
    entity: Invoice,
    track: ['status'],
  })
  @Permissions(WRITE)
  @Post('invoices/:id/void')
  voidInvoice(@Param('id', ParseIntPipe) id: number) {
    return this.invoicesService.void(id);
  }

  // ─── Payments ────────────────────────────────────────────────────────

  @Permissions(READ)
  @Get('payments')
  getPayments(@Paginate() query: PaginateQuery) {
    return this.paymentsService.list(query);
  }

  @Permissions(READ)
  @Get('payments/:id')
  getPayment(@Param('id', ParseIntPipe) id: number) {
    return this.paymentsService.get(id);
  }

  /** Re-read the status from the provider (e.g. a webhook never arrived). */
  @Permissions(WRITE)
  @Post('payments/:id/sync')
  syncPayment(@Param('id', ParseIntPipe) id: number) {
    return this.paymentsService.sync(id);
  }

  @AuditLog({
    action: 'resource_update',
    target: 'payment',
    message: 'payment_refunded',
    entity: Payment,
    track: ['status', 'refunded_minor'],
  })
  @Permissions(WRITE)
  @Post('payments/:id/refund')
  refund(@Param('id', ParseIntPipe) id: number, @Body() dto: RefundDto) {
    return this.paymentsService.refund(id, dto.amount_minor);
  }

  // ─── Plans ───────────────────────────────────────────────────────────

  @Permissions([
    { resource: RESSOURCE.plan, actions: [ACTION.read] },
    { resource: RESSOURCE.admin, actions: [ACTION.read] },
  ])
  @Get('plans')
  getPlans() {
    return this.plansService.listAll();
  }

  @AuditLog({ action: 'resource_create', target: 'plan', idParam: false })
  @Permissions([
    { resource: RESSOURCE.plan, actions: [ACTION.create] },
    { resource: RESSOURCE.admin, actions: [ACTION.create] },
  ])
  @Post('plans')
  createPlan(@Body() dto: CreatePlanDto) {
    return this.plansService.create(dto);
  }

  @AuditLog({
    action: 'resource_update',
    target: 'plan',
    entity: Plan,
    track: ['name', 'is_active', 'trial_days', 'features', 'interval'],
  })
  @Permissions([
    { resource: RESSOURCE.plan, actions: [ACTION.update] },
    { resource: RESSOURCE.admin, actions: [ACTION.update] },
  ])
  @Patch('plans/:id')
  updatePlan(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdatePlanDto) {
    return this.plansService.update(id, dto);
  }

  @AuditLog({
    action: 'resource_delete',
    target: 'plan',
    message: 'deleted_permanently',
    entity: Plan,
  })
  @Permissions([
    { resource: RESSOURCE.plan, actions: [ACTION.delete] },
    { resource: RESSOURCE.admin, actions: [ACTION.delete] },
  ])
  @Delete('plans/:id')
  deletePlan(@Param('id', ParseIntPipe) id: number) {
    return this.plansService.delete(id);
  }

  // ─── Subscriptions ───────────────────────────────────────────────────

  @Permissions(READ)
  @Get('subscriptions')
  getSubscriptions(@Paginate() query: PaginateQuery) {
    return this.subscriptionsService.list(query);
  }

  @Permissions(READ)
  @Get('subscriptions/:id')
  getSubscription(@Param('id', ParseIntPipe) id: number) {
    return this.subscriptionsService.get(id);
  }

  /** Immediately, voiding what's unpaid. */
  @AuditLog({
    action: 'resource_update',
    target: 'subscription',
    message: 'subscription_canceled',
    entity: Subscription,
    track: ['status'],
  })
  @Permissions(WRITE)
  @Post('subscriptions/:id/cancel')
  cancelSubscription(@Param('id', ParseIntPipe) id: number) {
    return this.subscriptionsService.cancelNow(id);
  }
}
