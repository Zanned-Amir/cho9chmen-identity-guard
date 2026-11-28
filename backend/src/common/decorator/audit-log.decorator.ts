import { SetMetadata } from '@nestjs/common';
import type { EntityTarget, ObjectLiteral } from 'typeorm';
import type { ActivityLogMessage } from 'src/modules/identity/admin-activity-log/types/activity-log-message';
import type { ActivityLogAction } from 'src/modules/identity/auth/types/auth.types';

export const AUDIT_LOG_KEY = 'audit_log';

export interface AuditLogOptions {
  action: ActivityLogAction;
  /** Journal target type, e.g. 'product', 'category'. */
  target: string;
  /** What happened beyond the action itself, as a code the backoffice
   * translates, e.g. 'photo_removed'. Omit when the action says it all. */
  message?: ActivityLogMessage;
  /** Route param holding the item id (default 'id'). `false` on create
   * routes: the id is read from the response instead. */
  idParam?: string | false;
  /** Read the item id from the request body instead, e.g. 'product_id'. */
  idBodyField?: string;
  /** Body field holding a list of ids, for bulk routes. */
  idsBodyField?: string;
  /** Bulk routes answering `{ succeeded, failed }`: one entry per item
   * that really succeeded, named from `entity`, instead of one entry for
   * the whole request. Needs `idsBodyField` and `entity`. */
  perSucceededItem?: boolean;
  /** Loaded before the handler runs (so a deleted item keeps its name)
   * and again after it, when `track` is set. */
  entity?: EntityTarget<ObjectLiteral>;
  /** Column the id is matched against when loading `entity` (default 'id'). */
  lookupField?: string;
  /** Relation loaded with `entity` whose name labels the entry, e.g. a
   * stock row labelled by its product. */
  labelRelation?: string;
  /** Fields saved with their before and after values in metadata.changes. */
  track?: string[];
}

/**
 * Records a Journal d'activité entry once the route has succeeded: who did
 * it, which item, and from which IP. Nothing is written when the handler
 * throws. Handled by AuditLogInterceptor (admin-activity-log module).
 *
 * Only for routes whose service does not already log the action itself,
 * or the Journal gets the same entry twice.
 */
export const AuditLog = (options: AuditLogOptions) =>
  SetMetadata(AUDIT_LOG_KEY, options);
