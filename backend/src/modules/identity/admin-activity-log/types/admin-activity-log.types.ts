import type { ActivityLogAction, ActivityLogStatus } from '../../auth/types/auth.types';
import type { ActivityLogMessage } from './activity-log-message';

export interface LogAdminActivityInput {
  actor_id?: number | null;
  actor_name?: string | null;
  actor_email?: string | null;
  action: ActivityLogAction;
  status?: ActivityLogStatus;
  target_type?: string | null;
  target_id?: string | number | null;
  target_label?: string | null;
  /** A code, translated by the backoffice. Its values go in metadata.params. */
  message?: ActivityLogMessage | null;
  ip_address?: string | null;
  metadata?: Record<string, any> | null;
}
