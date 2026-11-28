import {
  BadRequestException,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Logger,
  NotFoundException,
  Param,
  Post,
  type RawBodyRequest,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { BypassMaintenance } from 'src/common/decorator/bypass-maintenance.decorator';
import { Public } from 'src/common/decorator/public.decorator';
import { AppException } from 'src/common/errors/app.exception';
import { PAYMENT_PROVIDER, type PaymentProviderName } from '../billing.types';
import { PaymentsService } from './payments.service';
import { WebhookSignatureError } from './providers/payment-provider.interface';

/**
 * Provider → us. Public (providers can't sign in) and allowed during
 * maintenance (payments made before it must still be recorded); trust
 * comes from the signature check instead.
 *
 * 200 for anything handled or deliberately ignored, 400 for a bad
 * signature, 5xx for our own failures — the only case worth a retry.
 */
@Controller('billing/webhooks')
export class PaymentWebhooksController {
  private readonly logger = new Logger(PaymentWebhooksController.name);

  constructor(private readonly paymentsService: PaymentsService) {}

  @Public()
  @BypassMaintenance()
  @Post(':provider')
  @HttpCode(HttpStatus.OK)
  async receive(
    @Param('provider') provider: string,
    @Req() req: RawBodyRequest<Request>,
    @Headers() headers: Record<string, string | string[] | undefined>
  ) {
    if (!Object.values<string>(PAYMENT_PROVIDER).includes(provider)) {
      throw new NotFoundException();
    }
    if (!req.rawBody) throw new BadRequestException('Empty body');

    try {
      const result = await this.paymentsService.handleWebhook(
        provider as PaymentProviderName,
        req.rawBody,
        headers
      );
      return { received: true, result };
    } catch (error) {
      if (error instanceof WebhookSignatureError) {
        this.logger.warn(`${provider} webhook rejected: ${error.message}`);
        throw new BadRequestException('Invalid signature');
      }
      if (error instanceof AppException) throw new NotFoundException(); // provider disabled
      throw error;
    }
  }
}
