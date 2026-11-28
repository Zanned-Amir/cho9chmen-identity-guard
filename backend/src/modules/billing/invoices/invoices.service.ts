import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { FilterOperator, type PaginateConfig, type PaginateQuery, paginate } from 'nestjs-paginate';
import { AppException } from 'src/common/errors/app.exception';
import { ERROR_CODE } from 'src/common/errors/error-codes';
import { Organization } from 'src/modules/identity/organization/entities/organization.entity';
import { User } from 'src/modules/identity/users/entities/user.entity';
import { type EntityManager, In, Repository } from 'typeorm';
import { type Currency, INVOICE_STATUS, PAYER_TYPE, type Payer } from '../billing.types';
import { Invoice, type InvoiceBillingDetails, type InvoiceLine } from './invoice.entity';

export interface InvoiceLineInput {
  label: string;
  description?: string | null;
  quantity: number;
  unit_amount_minor: number;
  tax_rate?: number;
}

export interface CreateInvoiceInput {
  payer: Payer;
  currency: Currency;
  items: InvoiceLineInput[];
  description?: string | null;
  subscription_id?: number | null;
  period_start?: Date | null;
  period_end?: Date | null;
  billing_details?: InvoiceBillingDetails | null;
  /** false keeps it a draft (no number, not payable). Default true. */
  issue?: boolean;
  /** Overrides BILLING_INVOICE_DUE_DAYS. */
  due_days?: number;
}

export const invoicePaginationConfig: PaginateConfig<Invoice> = {
  sortableColumns: ['id', 'created_at', 'issued_at', 'due_at', 'paid_at', 'total_minor'],
  defaultSortBy: [['id', 'DESC']],
  searchableColumns: ['number', 'description'],
  filterableColumns: {
    status: [FilterOperator.EQ, FilterOperator.IN],
    currency: [FilterOperator.EQ],
    subscription_id: [FilterOperator.EQ, FilterOperator.NULL],
    payer_type: [FilterOperator.EQ],
    payer_id: [FilterOperator.EQ],
    created_at: [FilterOperator.GTE, FilterOperator.LTE, FilterOperator.BTW],
  },
  maxLimit: 100,
};

/**
 * Totals in integer minor units: per line, subtotal = quantity × unit and
 * tax = round(subtotal × rate / 100); the invoice adds the lines up. Line
 * taxes are rounded individually, which is what's printed on each line.
 */
export function computeLines(items: InvoiceLineInput[]) {
  const lines: InvoiceLine[] = items.map((item) => {
    const subtotal_minor = item.quantity * item.unit_amount_minor;
    const tax_rate = item.tax_rate ?? 0;
    const tax_minor = Math.round((subtotal_minor * tax_rate) / 100);
    return {
      label: item.label,
      description: item.description ?? null,
      quantity: item.quantity,
      unit_amount_minor: item.unit_amount_minor,
      tax_rate,
      subtotal_minor,
      tax_minor,
      total_minor: subtotal_minor + tax_minor,
    };
  });
  const subtotal_minor = lines.reduce((sum, l) => sum + l.subtotal_minor, 0);
  const tax_minor = lines.reduce((sum, l) => sum + l.tax_minor, 0);
  return { lines, subtotal_minor, tax_minor, total_minor: subtotal_minor + tax_minor };
}

@Injectable()
export class InvoicesService {
  constructor(
    @InjectRepository(Invoice)
    private readonly invoiceRepository: Repository<Invoice>,
    private readonly configService: ConfigService
  ) {}

  /** In the caller's transaction (subscriptions create theirs alongside). */
  async create(manager: EntityManager, input: CreateInvoiceInput): Promise<Invoice> {
    const { lines, subtotal_minor, tax_minor, total_minor } = computeLines(input.items);
    const invoice = manager.create(Invoice, {
      payer_type: input.payer.type,
      payer_id: input.payer.id,
      subscription_id: input.subscription_id ?? null,
      status: INVOICE_STATUS.DRAFT,
      currency: input.currency,
      items: lines,
      subtotal_minor,
      tax_minor,
      total_minor,
      description: input.description ?? null,
      billing_details: input.billing_details ?? (await this.billingDetails(manager, input.payer)),
      period_start: input.period_start ?? null,
      period_end: input.period_end ?? null,
    });
    if (input.issue !== false) await this.applyIssue(manager, invoice, input.due_days);
    return manager.save(invoice);
  }

  /** A one-off invoice (backoffice), in its own transaction. */
  createOneOff(input: CreateInvoiceInput): Promise<Invoice> {
    return this.invoiceRepository.manager.transaction((manager) => this.create(manager, input));
  }

  /** Draft → open: numbered, dated, payable. */
  async issue(invoice_id: number): Promise<Invoice> {
    return this.invoiceRepository.manager.transaction(async (manager) => {
      const invoice = await manager.findOne(Invoice, {
        where: { id: invoice_id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!invoice) throw new NotFoundException('Invoice not found');
      if (invoice.status !== INVOICE_STATUS.DRAFT) {
        throw AppException.conflict(ERROR_CODE.INVOICE_NOT_PAYABLE, { status: invoice.status });
      }
      await this.applyIssue(manager, invoice);
      return manager.save(invoice);
    });
  }

  /** Cancel an unpaid invoice for good. */
  async void(invoice_id: number, manager?: EntityManager): Promise<Invoice> {
    const run = async (m: EntityManager) => {
      const invoice = await m.findOne(Invoice, {
        where: { id: invoice_id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!invoice) throw new NotFoundException('Invoice not found');
      if (invoice.status !== INVOICE_STATUS.OPEN && invoice.status !== INVOICE_STATUS.DRAFT) {
        throw AppException.conflict(ERROR_CODE.INVOICE_NOT_VOIDABLE, { status: invoice.status });
      }
      invoice.status = INVOICE_STATUS.VOID;
      invoice.voided_at = new Date();
      return m.save(invoice);
    };
    return manager ? run(manager) : this.invoiceRepository.manager.transaction(run);
  }

  /** Void every unpaid invoice of a subscription that just ended. */
  async voidOpenForSubscription(manager: EntityManager, subscription_id: number) {
    await manager.update(
      Invoice,
      { subscription_id, status: In([INVOICE_STATUS.OPEN, INVOICE_STATUS.DRAFT]) },
      { status: INVOICE_STATUS.VOID, voided_at: new Date() }
    );
  }

  /**
   * Called when a payment for it succeeds. Paid even if it had been voided
   * meanwhile: the money arrived, and refunding is a separate decision.
   */
  async markPaid(manager: EntityManager, invoice_id: number, paid_at: Date): Promise<Invoice> {
    const invoice = await manager.findOneOrFail(Invoice, {
      where: { id: invoice_id },
      lock: { mode: 'pessimistic_write' },
    });
    if (invoice.status !== INVOICE_STATUS.PAID) {
      invoice.status = INVOICE_STATUS.PAID;
      invoice.paid_at = paid_at;
      await manager.save(invoice);
    }
    return invoice;
  }

  async markRefunded(manager: EntityManager, invoice_id: number) {
    await manager.update(Invoice, { id: invoice_id }, { status: INVOICE_STATUS.REFUNDED });
  }

  // ─── Reading ─────────────────────────────────────────────────────────

  listForPayer(payer: Payer, query: PaginateQuery) {
    const qb = this.invoiceRepository
      .createQueryBuilder('invoice')
      .where('invoice.payer_type = :type AND invoice.payer_id = :id', payer)
      .andWhere('invoice.status != :draft', { draft: INVOICE_STATUS.DRAFT });
    return paginate(query, qb, invoicePaginationConfig);
  }

  /** Scoped to the payer: someone else's invoice is a 404, not a 403. */
  async getForPayer(payer: Payer, invoice_id: number): Promise<Invoice> {
    const invoice = await this.invoiceRepository.findOne({
      where: { id: invoice_id, payer_type: payer.type, payer_id: payer.id },
    });
    if (!invoice || invoice.status === INVOICE_STATUS.DRAFT) {
      throw new NotFoundException('Invoice not found');
    }
    return invoice;
  }

  list(query: PaginateQuery) {
    return paginate(query, this.invoiceRepository, invoicePaginationConfig);
  }

  async get(invoice_id: number): Promise<Invoice> {
    const invoice = await this.invoiceRepository.findOne({ where: { id: invoice_id } });
    if (!invoice) throw new NotFoundException('Invoice not found');
    return invoice;
  }

  /** Throws unless the payer exists (for backoffice-created invoices). */
  async assertPayerExists(payer: Payer) {
    const exists =
      payer.type === PAYER_TYPE.USER
        ? await this.invoiceRepository.manager.exists(User, { where: { id: payer.id } })
        : await this.invoiceRepository.manager.exists(Organization, { where: { id: payer.id } });
    if (!exists) throw new NotFoundException(`${payer.type} #${payer.id} not found`);
  }

  // ─── Internals ───────────────────────────────────────────────────────

  private async applyIssue(manager: EntityManager, invoice: Invoice, due_days?: number) {
    const [{ seq }] = await manager.query(`SELECT nextval('invoice_number_seq') AS seq`);
    const now = new Date();
    const due = new Date(now);
    due.setDate(
      due.getDate() +
        (due_days ?? this.configService.getOrThrow<number>('BILLING_INVOICE_DUE_DAYS'))
    );

    invoice.number = `INV-${now.getUTCFullYear()}-${String(seq).padStart(6, '0')}`;
    invoice.status = INVOICE_STATUS.OPEN;
    invoice.issued_at = now;
    invoice.due_at = due;
  }

  /** Who is billed, frozen on the invoice: the user, or the organization. */
  private async billingDetails(
    manager: EntityManager,
    payer: Payer
  ): Promise<InvoiceBillingDetails> {
    if (payer.type === PAYER_TYPE.USER) {
      const user = await manager.findOne(User, {
        where: { id: payer.id },
        select: ['id', 'full_name', 'email'],
      });
      return { name: user?.full_name ?? `User #${payer.id}`, email: user?.email ?? null };
    }
    const organization = await manager.findOne(Organization, {
      where: { id: payer.id },
      relations: ['owner'],
      withDeleted: true,
    });
    return {
      name: organization?.name ?? `Organization #${payer.id}`,
      company: organization?.name ?? null,
      email: organization?.owner?.email ?? null,
    };
  }
}
