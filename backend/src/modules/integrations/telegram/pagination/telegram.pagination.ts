import { FilterOperator, type PaginateConfig } from 'nestjs-paginate';

import type { TelegramLink } from '../entities/telegram-link.entity';

export const telegramLinksPaginationConfig: PaginateConfig<TelegramLink> = {
  sortableColumns: ['created_at', 'updated_at', 'authorized_at', 'expires_at'],
  searchableColumns: ['chat_id'],
  defaultSortBy: [['created_at', 'DESC']],
  filterableColumns: {
    id: [FilterOperator.EQ],
    user_id: [FilterOperator.EQ],
    chat_id: [FilterOperator.EQ, FilterOperator.ILIKE],
    is_active: [FilterOperator.EQ],
    authorized_at: [
      FilterOperator.EQ,
      FilterOperator.GTE,
      FilterOperator.LTE,
      FilterOperator.BTW,
    ],
    expires_at: [
      FilterOperator.EQ,
      FilterOperator.GTE,
      FilterOperator.LTE,
      FilterOperator.BTW,
    ],
    'user.id': [FilterOperator.EQ],
    'user.email': [FilterOperator.EQ, FilterOperator.ILIKE],
  },
  maxLimit: 100,
  relations: ['user'],
};
