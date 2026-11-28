import { Body, Controller, Get, Param, ParseIntPipe, Post } from '@nestjs/common';
import { Paginate, type PaginateQuery } from 'nestjs-paginate';
import { CurrentUser } from 'src/common/decorator/current-user.decorator';
import { Permissions } from 'src/common/decorator/permissions.decorator';
import { Public } from 'src/common/decorator/public.decorator';
import { ACTION, RESSOURCE } from 'src/modules/identity/auth/types/auth.types';
import {
  CurrentOrganization,
  OrganizationPermissions,
} from 'src/modules/identity/organization/decorators/organization.decorators';
import type { Organization } from 'src/modules/identity/organization/entities/organization.entity';
import type { User } from 'src/modules/identity/users/entities/user.entity';
import { ChangePlanDto, PayInvoiceDto, SubscribeDto } from './billing.dto';
import { PAYER_TYPE, type Payer } from './billing.types';
import { InvoicesService } from './invoices/invoices.service';
import { PaymentsService } from './payments/payments.service';
import { PlansService } from './subscriptions/plans.service';
import { SubscriptionsService } from './subscriptions/subscriptions.service';

const userPayer = (user: User): Payer => ({ type: PAYER_TYPE.USER, id: user.id });
const orgPayer = (organization: Organization): Payer => ({
  type: PAYER_TYPE.ORGANIZATION,
  id: organization.id,
});

/** What anyone can see before paying: the catalogue and payment methods. */
@Controller('billing')
export class BillingCatalogController {
  constructor(
    private readonly plansService: PlansService,
    private readonly paymentsService: PaymentsService
  ) {}

  @Public()
  @Get('plans')
  getPlans() {
    return this.plansService.listActive();
  }

  @Public()
  @Get('providers')
  getProviders() {
    return this.paymentsService.enabledProviders();
  }
}

/** A user's own invoices, payments and subscription. */
@Controller('billing/me')
export class MyBillingController {
  constructor(
    private readonly invoicesService: InvoicesService,
    private readonly paymentsService: PaymentsService,
    private readonly subscriptionsService: SubscriptionsService
  ) {}

  @Permissions([{ resource: RESSOURCE.billing, actions: [ACTION.read] }])
  @Get('invoices')
  getInvoices(@CurrentUser() user: User, @Paginate() query: PaginateQuery) {
    return this.invoicesService.listForPayer(userPayer(user), query);
  }

  @Permissions([{ resource: RESSOURCE.billing, actions: [ACTION.read] }])
  @Get('invoices/:id')
  getInvoice(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number) {
    return this.invoicesService.getForPayer(userPayer(user), id);
  }

  @Permissions([{ resource: RESSOURCE.billing, actions: [ACTION.read] }])
  @Get('invoices/:id/payments')
  getInvoicePayments(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number) {
    return this.paymentsService.listForInvoice(userPayer(user), id);
  }

  /** Returns the payment with `checkout_url` to redirect to. */
  @Permissions([{ resource: RESSOURCE.billing, actions: [ACTION.update] }])
  @Post('invoices/:id/pay')
  pay(
    @CurrentUser() user: User,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: PayInvoiceDto
  ) {
    return this.paymentsService.startCheckout(userPayer(user), id, dto.provider, user);
  }

  /** The return page asks this with the `payment` query parameter. */
  @Permissions([{ resource: RESSOURCE.billing, actions: [ACTION.read] }])
  @Get('payments/:reference')
  getPayment(@CurrentUser() user: User, @Param('reference') reference: string) {
    return this.paymentsService.getByReferenceForPayer(userPayer(user), reference);
  }

  @Permissions([{ resource: RESSOURCE.billing, actions: [ACTION.read] }])
  @Get('subscription')
  getSubscription(@CurrentUser() user: User) {
    return this.subscriptionsService.getCurrent(userPayer(user));
  }

  @Permissions([{ resource: RESSOURCE.billing, actions: [ACTION.read] }])
  @Get('features')
  getFeatures(@CurrentUser() user: User) {
    return this.subscriptionsService.getFeatures(userPayer(user));
  }

  /** Paid plans return the first invoice to pay. */
  @Permissions([{ resource: RESSOURCE.billing, actions: [ACTION.update] }])
  @Post('subscription')
  subscribe(@CurrentUser() user: User, @Body() dto: SubscribeDto) {
    return this.subscriptionsService.subscribe(userPayer(user), dto.plan_code, dto.currency);
  }

  @Permissions([{ resource: RESSOURCE.billing, actions: [ACTION.update] }])
  @Post('subscription/cancel')
  cancel(@CurrentUser() user: User) {
    return this.subscriptionsService.cancel(userPayer(user));
  }

  @Permissions([{ resource: RESSOURCE.billing, actions: [ACTION.update] }])
  @Post('subscription/resume')
  resume(@CurrentUser() user: User) {
    return this.subscriptionsService.resume(userPayer(user));
  }

  @Permissions([{ resource: RESSOURCE.billing, actions: [ACTION.update] }])
  @Post('subscription/change-plan')
  changePlan(@CurrentUser() user: User, @Body() dto: ChangePlanDto) {
    return this.subscriptionsService.changePlan(userPayer(user), dto.plan_code);
  }
}

/**
 * The current organization's (x-organization-id) invoices and subscription,
 * by organization role: organization_billing:read / :update.
 */
@Controller('billing/organization')
export class OrganizationBillingController {
  constructor(
    private readonly invoicesService: InvoicesService,
    private readonly paymentsService: PaymentsService,
    private readonly subscriptionsService: SubscriptionsService
  ) {}

  @OrganizationPermissions('organization_billing:read')
  @Get('invoices')
  getInvoices(@CurrentOrganization() org: Organization, @Paginate() query: PaginateQuery) {
    return this.invoicesService.listForPayer(orgPayer(org), query);
  }

  @OrganizationPermissions('organization_billing:read')
  @Get('invoices/:id')
  getInvoice(@CurrentOrganization() org: Organization, @Param('id', ParseIntPipe) id: number) {
    return this.invoicesService.getForPayer(orgPayer(org), id);
  }

  @OrganizationPermissions('organization_billing:read')
  @Get('invoices/:id/payments')
  getInvoicePayments(
    @CurrentOrganization() org: Organization,
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.paymentsService.listForInvoice(orgPayer(org), id);
  }

  @OrganizationPermissions('organization_billing:update')
  @Post('invoices/:id/pay')
  pay(
    @CurrentUser() user: User,
    @CurrentOrganization() org: Organization,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: PayInvoiceDto
  ) {
    return this.paymentsService.startCheckout(orgPayer(org), id, dto.provider, user);
  }

  @OrganizationPermissions('organization_billing:read')
  @Get('payments/:reference')
  getPayment(@CurrentOrganization() org: Organization, @Param('reference') reference: string) {
    return this.paymentsService.getByReferenceForPayer(orgPayer(org), reference);
  }

  @OrganizationPermissions('organization_billing:read')
  @Get('subscription')
  getSubscription(@CurrentOrganization() org: Organization) {
    return this.subscriptionsService.getCurrent(orgPayer(org));
  }

  /** Any member may see what the organization's plan includes. */
  @OrganizationPermissions()
  @Get('features')
  getFeatures(@CurrentOrganization() org: Organization) {
    return this.subscriptionsService.getFeatures(orgPayer(org));
  }

  @OrganizationPermissions('organization_billing:update')
  @Post('subscription')
  subscribe(@CurrentOrganization() org: Organization, @Body() dto: SubscribeDto) {
    return this.subscriptionsService.subscribe(orgPayer(org), dto.plan_code, dto.currency);
  }

  @OrganizationPermissions('organization_billing:update')
  @Post('subscription/cancel')
  cancel(@CurrentOrganization() org: Organization) {
    return this.subscriptionsService.cancel(orgPayer(org));
  }

  @OrganizationPermissions('organization_billing:update')
  @Post('subscription/resume')
  resume(@CurrentOrganization() org: Organization) {
    return this.subscriptionsService.resume(orgPayer(org));
  }

  @OrganizationPermissions('organization_billing:update')
  @Post('subscription/change-plan')
  changePlan(@CurrentOrganization() org: Organization, @Body() dto: ChangePlanDto) {
    return this.subscriptionsService.changePlan(orgPayer(org), dto.plan_code);
  }
}
