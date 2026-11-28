import { FilterOperator, type PaginateConfig } from 'nestjs-paginate';
import type { Session } from '../entities/session.entity';

export const sessionPaginationConfig: PaginateConfig<Session> = {
  sortableColumns: ['created_at', 'updated_at', 'revoked_at'],
  searchableColumns: ['device_fingerprint', 'ip_address', 'user_agent'],
  defaultSortBy: [
    ['last_activity_at', 'DESC'],
    ['created_at', 'DESC'],
  ],
  filterableColumns: {
    id: [FilterOperator.EQ],
    user_id: [FilterOperator.EQ],
    created_at: [FilterOperator.GTE, FilterOperator.LTE, FilterOperator.BTW],
    updated_at: [FilterOperator.GTE, FilterOperator.LTE, FilterOperator.BTW],
    revoked_at: [FilterOperator.GTE, FilterOperator.LTE, FilterOperator.BTW],
    revoke_reason: [FilterOperator.EQ, FilterOperator.IN],
    scope: [FilterOperator.EQ],
    is_active: [FilterOperator.EQ],
  },
  maxLimit: 100,
  relations: ['user', 'user.roles'],
};
