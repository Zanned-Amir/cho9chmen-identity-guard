import { Injectable } from '@nestjs/common';
import { AppException } from 'src/common/errors/app.exception';
import { ERROR_CODE } from 'src/common/errors/error-codes';
import { type Currency, PROVIDER_CURRENCIES, type PaymentProviderName } from '../../billing.types';
import { FlouciProvider } from './flouci.provider';
import type { PaymentProvider } from './payment-provider.interface';
import { StripeProvider } from './stripe.provider';

/** Add a provider: implement PaymentProvider, register it here and in PROVIDER_CURRENCIES. */
@Injectable()
export class PaymentProviderRegistry {
  private readonly providers: Record<PaymentProviderName, PaymentProvider>;

  constructor(flouci: FlouciProvider, stripe: StripeProvider) {
    this.providers = { flouci, stripe };
  }

  /** An enabled provider, or a refusal the client can show. */
  get(name: PaymentProviderName): PaymentProvider {
    const provider = this.providers[name];
    if (!provider?.isEnabled()) {
      throw AppException.badRequest(ERROR_CODE.PAYMENT_PROVIDER_UNAVAILABLE, { provider: name });
    }
    return provider;
  }

  /** For checkout: enabled, and able to charge this currency. */
  getForCurrency(name: PaymentProviderName, currency: Currency): PaymentProvider {
    const provider = this.get(name);
    if (!PROVIDER_CURRENCIES[name].includes(currency)) {
      throw AppException.badRequest(ERROR_CODE.PAYMENT_CURRENCY_NOT_SUPPORTED, {
        provider: name,
        currency,
        supported: [...PROVIDER_CURRENCIES[name]],
      });
    }
    return provider;
  }

  /** Enabled providers and their currencies, for the checkout page. */
  listEnabled() {
    return (Object.keys(this.providers) as PaymentProviderName[])
      .filter((name) => this.providers[name].isEnabled())
      .map((name) => ({ provider: name, currencies: [...PROVIDER_CURRENCIES[name]] }));
  }
}
