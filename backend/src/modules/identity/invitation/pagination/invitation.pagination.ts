import { FilterOperator, type PaginateConfig } from 'nestjs-paginate';
import type { Invitation } from '../entities/invitation.entity';

const DATE_FILTERS = [FilterOperator.GTE, FilterOperator.LTE, FilterOperator.BTW];

export const invitationPaginationConfig: PaginateConfig<Invitation> = {
  sortableColumns: ['id', 'created_at', 'expires_at', 'resolved_at', 'status', 'email'],
  searchableColumns: ['email'],
  defaultSortBy: [['created_at', 'DESC']],
  filterableColumns: {
    id: [FilterOperator.EQ, FilterOperator.IN],
    email: [FilterOperator.EQ, FilterOperator.ILIKE],
    status: [FilterOperator.EQ, FilterOperator.IN],
    role_id: [FilterOperator.EQ, FilterOperator.IN],
    target_type: [FilterOperator.EQ],
    target_id: [FilterOperator.EQ],
    inviter_id: [FilterOperator.EQ],
    user_id: [FilterOperator.EQ, FilterOperator.NULL],
    expires_at: DATE_FILTERS,
    created_at: DATE_FILTERS,
  },
  relations: ['inviter', 'role'],
  select: [
    'id',
    'email',
    'target_type',
    'target_id',
    'user_id',
    'inviter_id',
    'role_id',
    'status',
    'expires_at',
    'resolved_at',
    'created_at',
    'inviter.id',
    'inviter.full_name',
    'role.id',
    'role.name',
    'role.label',
  ],
  maxLimit: 100,
};
