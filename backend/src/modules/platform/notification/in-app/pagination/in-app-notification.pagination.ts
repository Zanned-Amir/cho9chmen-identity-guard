import {
  FilterOperator,
  PaginateConfig,
  PaginationType,
} from 'nestjs-paginate';
import { Notification } from '../entities/notification.entity';

export const notificationPaginationConfig: PaginateConfig<Notification> = {
  sortableColumns: ['created_at', 'id'],
  searchableColumns: ['type', 'data'],
  defaultSortBy: [['created_at', 'DESC']],
  filterableColumns: {
    id: [FilterOperator.EQ],
    type: [FilterOperator.EQ, FilterOperator.ILIKE],
    created_at: [
      FilterOperator.EQ,
      FilterOperator.GTE,
      FilterOperator.LTE,
      FilterOperator.BTW,
    ],
  },

  maxLimit: 30,
  paginationType: PaginationType.CURSOR,
};
