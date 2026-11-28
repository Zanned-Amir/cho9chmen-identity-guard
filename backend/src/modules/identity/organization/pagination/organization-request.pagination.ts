import { FilterOperator, type PaginateConfig } from 'nestjs-paginate';
import type { OrganizationRequest } from '../entities/organization-request.entity';

const DATE_FILTERS = [FilterOperator.GTE, FilterOperator.LTE, FilterOperator.BTW];

const BASE: PaginateConfig<OrganizationRequest> = {
  sortableColumns: ['id', 'created_at', 'reviewed_at', 'status', 'name'],
  searchableColumns: ['name', 'slug'],
  defaultSortBy: [['created_at', 'DESC']],
  filterableColumns: {
    status: [FilterOperator.EQ, FilterOperator.IN],
    created_at: DATE_FILTERS,
    reviewed_at: DATE_FILTERS,
  },
  maxLimit: 100,
};

/** The requester's own; no reviewer identity. */
export const myOrganizationRequestPaginationConfig: PaginateConfig<OrganizationRequest> = BASE;

export const adminOrganizationRequestPaginationConfig: PaginateConfig<OrganizationRequest> = {
  ...BASE,
  searchableColumns: ['name', 'slug', 'requester.email', 'requester.full_name'],
  filterableColumns: {
    ...BASE.filterableColumns,
    requester_id: [FilterOperator.EQ],
    reviewed_by_id: [FilterOperator.EQ, FilterOperator.NULL],
  },
  relations: ['requester', 'reviewed_by'],
  select: [
    'id',
    'requester_id',
    'name',
    'slug',
    'description',
    'language',
    'timezone',
    'details',
    'status',
    'review_note',
    'reviewed_by_id',
    'reviewed_at',
    'organization_id',
    'created_at',
    'requester.id',
    'requester.full_name',
    'requester.email',
    'reviewed_by.id',
    'reviewed_by.full_name',
  ],
};
