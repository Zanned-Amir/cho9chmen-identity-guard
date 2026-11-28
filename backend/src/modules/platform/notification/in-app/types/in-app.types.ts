import {
  NotificationTemplateType,
  NotificationScope,
} from '../../types/notification.types';

export interface NotifyInAppInput {
  type: NotificationTemplateType;

  data?: Record<string, unknown>;

  recipient_user_ids?: number[];

  roles?: string[];

  scopes?: NotificationScope[];

  target_type?: NotificationTargetType;
}

export type NotificationFeedItem = {
  id: number;

  type: string;

  data: Record<string, unknown>;

  is_read: boolean;

  read_at: Date | null;

  created_at: Date;
};

export const NOTIFICATION_TARGET_TYPES = {
  USER: 'user', // For notifications targeting specific users
  ROLE: 'role', // For notifications targeting users with specific roles
  GROUP: 'group', // For notifications targeting specific groups of users
  BROADCAST: 'broadcast', // For notifications targeting all users
} as const;

export type NotificationTargetType =
  (typeof NOTIFICATION_TARGET_TYPES)[keyof typeof NOTIFICATION_TARGET_TYPES];

export const NOTIFICATION_TARGET_TYPE_VALUES = Object.values(
  NOTIFICATION_TARGET_TYPES,
);
