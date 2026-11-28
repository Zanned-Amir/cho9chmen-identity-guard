/**
 * Per-record timeline (ActivityLogService.logActivity): what happened to
 * one entity, in order. Add your own domain entities and actions here.
 */
export const ACTIVITY_LOG_ENTITY_TYPE = {
  user: 'user',
} as const;

export type ActivityLogEntityType =
  (typeof ACTIVITY_LOG_ENTITY_TYPE)[keyof typeof ACTIVITY_LOG_ENTITY_TYPE];

export const ACTIVITY_LOG_ACTION = {
  created: 'created',
  updated: 'updated',
  deleted: 'deleted',
  restored: 'restored',
  status_changed: 'status_changed',
} as const;

export type ActivityLogAction =
  (typeof ACTIVITY_LOG_ACTION)[keyof typeof ACTIVITY_LOG_ACTION];

export interface LogActivityInput {
  entity_type: ActivityLogEntityType;
  entity_id: string | number;
  action: ActivityLogAction;
  actor_id?: number | null;
  message?: string | null;
  metadata?: Record<string, any> | null;
}
