import {
  type CanActivate,
  type ExecutionContext,
  HttpStatus,
  Injectable,
  SetMetadata,
  UseGuards,
  applyDecorators,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AppException } from 'src/common/errors/app.exception';
import { ERROR_CODE } from 'src/common/errors/error-codes';
import type { OrganizationRequestContext } from 'src/modules/identity/organization/decorators/organization.decorators';
import { PAYER_TYPE, type Payer } from '../billing.types';
import { SubscriptionsService } from './subscriptions.service';

const REQUIRED_FEATURE_KEY = 'billing_required_feature';

/**
 * Only for payers whose plan has the feature switched on (or a positive
 * limit). The payer is the current organization on org-scoped routes
 * (@OrganizationPermissions), otherwise the signed-in user.
 *
 * The module using it must import BillingModule.
 */
export const RequiresFeature = (feature: string) =>
  applyDecorators(SetMetadata(REQUIRED_FEATURE_KEY, feature), UseGuards(PlanFeatureGuard));

@Injectable()
export class PlanFeatureGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly subscriptionsService: SubscriptionsService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const feature = this.reflector.getAllAndOverride<string>(REQUIRED_FEATURE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!feature) return true;

    const request = context.switchToHttp().getRequest();
    const orgContext = request.organizationContext as OrganizationRequestContext | undefined;
    const payer: Payer | null = orgContext
      ? { type: PAYER_TYPE.ORGANIZATION, id: orgContext.organization.id }
      : request.user?.id
        ? { type: PAYER_TYPE.USER, id: request.user.id }
        : null;

    const value = payer ? (await this.subscriptionsService.getFeatures(payer))[feature] : undefined;
    if (value === true || (typeof value === 'number' && value > 0)) return true;

    throw new AppException(HttpStatus.PAYMENT_REQUIRED, ERROR_CODE.FEATURE_NOT_AVAILABLE, {
      feature,
    });
  }
}
