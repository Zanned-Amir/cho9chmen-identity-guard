import { FilterOperator, type PaginateConfig } from 'nestjs-paginate';
import type { AdminActivityLog } from '../entities/admin-activity-log.entity';

export const adminActivityLogPaginateConfig: PaginateConfig<AdminActivityLog> = {
  sortableColumns: ['id', 'created_at', 'action', 'status'],
  searchableColumns: ['actor_name', 'actor_email', 'target_label', 'message'],
  defaultSortBy: [['created_at', 'DESC']],
  filterableColumns: {
    action: [FilterOperator.EQ, FilterOperator.IN],
    status: [FilterOperator.EQ, FilterOperator.IN],
    target_type: [FilterOperator.EQ, FilterOperator.IN],
    // One item's history (product, category and brand pages).
    target_id: [FilterOperator.EQ],
    actor_id: [FilterOperator.EQ],
    created_at: [FilterOperator.GTE, FilterOperator.LTE, FilterOperator.BTW],
  },
  maxLimit: 100,
};
