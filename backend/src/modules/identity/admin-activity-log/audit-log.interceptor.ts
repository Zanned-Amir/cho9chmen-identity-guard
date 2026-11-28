import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import * as requestIp from 'request-ip';
import { type Observable, tap } from 'rxjs';
import { DataSource, In, type ObjectLiteral } from 'typeorm';
import {
  AUDIT_LOG_KEY,
  type AuditLogOptions,
} from 'src/common/decorator/audit-log.decorator';
import type { User } from 'src/modules/identity/users/entities/user.entity';
import { AdminActivityLogService } from './admin-activity-log.service';

type AuditedRequest = Request & { user?: User };
type Row = ObjectLiteral | null;

// First non-empty one names the item in the Journal.
const LABEL_FIELDS = [
  'name',
  'title',
  'label',
  'meta_title',
  'reference',
  'code',
  'query',
  'term',
  'slug',
  'full_name',
  'email',
];

function pickLabel(source: unknown): string | null {
  if (!source || typeof source !== 'object') return null;
  for (const field of LABEL_FIELDS) {
    const value = (source as ObjectLiteral)[field];
    if (typeof value === 'string' && value.trim()) return value.trim().slice(0, 255);
  }
  return null;
}

/** The global ResponseInterceptor may already have wrapped the value. */
function unwrapResponse(response: unknown): unknown {
  if (response && typeof response === 'object' && 'server_meta' in response && 'data' in response) {
    return (response as { data: unknown }).data;
  }
  return response;
}

const toIdKey = (value: unknown) => (/^\d+$/.test(String(value)) ? Number(value) : String(value));

function comparable(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function diffFields(before: ObjectLiteral, after: ObjectLiteral, fields: string[]) {
  const changes: Record<string, { before: unknown; after: unknown }> = {};
  for (const field of fields) {
    if (comparable(before[field]) !== comparable(after[field])) {
      changes[field] = { before: before[field] ?? null, after: after[field] ?? null };
    }
  }
  return changes;
}

@Injectable()
export class AuditLogInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly dataSource: DataSource,
    private readonly adminActivityLogService: AdminActivityLogService,
  ) {}

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
    const options = this.reflector.get<AuditLogOptions | undefined>(
      AUDIT_LOG_KEY,
      context.getHandler(),
    );
    if (!options || context.getType() !== 'http') return next.handle();

    const request = context.switchToHttp().getRequest<AuditedRequest>();

    if (options.perSucceededItem && options.idsBodyField && options.entity) {
      const ids = (request.body as ObjectLiteral | undefined)?.[options.idsBodyField];
      // Names read before the handler runs: a permanent delete removes them.
      const rows = Array.isArray(ids) ? await this.loadMany(options, ids) : new Map<string, ObjectLiteral>();
      return next.handle().pipe(
        tap((response) => {
          // Not awaited: the Journal entry must never slow down or fail the
          // action it describes.
          void this.recordSucceededItems(options, request, rows, response);
        }),
      );
    }

    const requestId = this.resolveRequestId(options, request);
    // Read before the handler runs: a deleted item still has its name here,
    // and `track` needs the old values.
    const before = requestId !== null ? await this.load(options, requestId) : null;

    return next.handle().pipe(
      tap((response) => {
        void this.record(options, request, requestId, before, response);
      }),
    );
  }

  private resolveRequestId(options: AuditLogOptions, request: AuditedRequest): string | null {
    if (options.idBodyField) {
      const value = (request.body as ObjectLiteral | undefined)?.[options.idBodyField];
      return value === undefined || value === null ? null : String(value);
    }
    if (options.idParam === false) return null;
    const value = request.params?.[options.idParam ?? 'id'];
    return value ? String(value) : null;
  }

  private async load(options: AuditLogOptions, id: string): Promise<Row> {
    if (!options.entity) return null;
    try {
      return await this.dataSource.getRepository(options.entity).findOne({
        where: { [options.lookupField ?? 'id']: toIdKey(id) },
        relations: options.labelRelation ? [options.labelRelation] : undefined,
        withDeleted: true,
      });
    } catch {
      return null;
    }
  }

  private async loadMany(
    options: AuditLogOptions,
    ids: unknown[],
  ): Promise<Map<string, ObjectLiteral>> {
    const rows = new Map<string, ObjectLiteral>();
    if (!options.entity || ids.length === 0) return rows;
    const field = options.lookupField ?? 'id';
    try {
      const found = await this.dataSource.getRepository(options.entity).find({
        where: { [field]: In(ids.map(toIdKey)) },
        withDeleted: true,
      });
      for (const row of found) rows.set(String(row[field]), row);
    } catch {
      // Entries are still written, only without names.
    }
    return rows;
  }

  private actorFields(request: AuditedRequest) {
    const user = request.user;
    if (!user?.id) return null;
    return {
      actor_id: user.id,
      actor_name: user.full_name,
      actor_email: user.email,
      ip_address: requestIp.getClientIp(request) ?? null,
    };
  }

  private async record(
    options: AuditLogOptions,
    request: AuditedRequest,
    requestId: string | null,
    before: Row,
    response: unknown,
  ): Promise<void> {
    try {
      const actor = this.actorFields(request);
      if (!actor) return;

      const result = unwrapResponse(response) as ObjectLiteral | null | undefined;
      const resultId = result && (typeof result.id === 'number' || typeof result.id === 'string')
        ? String(result.id)
        : null;
      const id = requestId ?? resultId;
      const after = options.track && id !== null ? await this.load(options, id) : null;

      const bulkIds = options.idsBodyField
        ? (request.body as ObjectLiteral | undefined)?.[options.idsBodyField]
        : undefined;
      const isBulk = Array.isArray(bulkIds);

      const labelled = (row: unknown) =>
        options.labelRelation && row && typeof row === 'object'
          ? (row as ObjectLiteral)[options.labelRelation]
          : row;
      const label = isBulk
        ? `${bulkIds.length} élément${bulkIds.length > 1 ? 's' : ''}`
        : (pickLabel(labelled(after)) ??
          pickLabel(labelled(before)) ??
          pickLabel(result) ??
          pickLabel(request.body));

      const changes =
        options.track && before && after ? diffFields(before, after, options.track) : {};
      const metadata: Record<string, unknown> = {};
      if (Object.keys(changes).length > 0) metadata.changes = changes;
      if (isBulk) metadata.ids = bulkIds;

      await this.adminActivityLogService.log({
        ...actor,
        action: options.action,
        target_type: options.target,
        target_id: isBulk ? null : id,
        target_label: label,
        message: options.message ?? null,
        metadata: Object.keys(metadata).length > 0 ? metadata : null,
      });
    } catch {
      // Same rule as AdminActivityLogService.log: never break the action.
    }
  }

  /** One entry per id listed in `succeeded`, so an item the bulk action
   * refused (still linked to products, not in the trash…) is not recorded
   * as done. */
  private async recordSucceededItems(
    options: AuditLogOptions,
    request: AuditedRequest,
    rows: Map<string, ObjectLiteral>,
    response: unknown,
  ): Promise<void> {
    try {
      const actor = this.actorFields(request);
      if (!actor) return;

      const result = unwrapResponse(response) as { succeeded?: unknown } | null | undefined;
      const succeeded = Array.isArray(result?.succeeded) ? result.succeeded : [];

      await Promise.all(
        succeeded.map((id) =>
          this.adminActivityLogService.log({
            ...actor,
            action: options.action,
            target_type: options.target,
            target_id: String(id),
            target_label: pickLabel(rows.get(String(id))),
            message: options.message ?? null,
          }),
        ),
      );
    } catch {
      // Same rule as AdminActivityLogService.log: never break the action.
    }
  }
}
