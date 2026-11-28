import { FilterOperator, type PaginateConfig } from 'nestjs-paginate';
import type { OrganizationMember } from '../entities/organization-member.entity';
import type { Organization } from '../entities/organization.entity';

const DATE_FILTERS = [FilterOperator.GTE, FilterOperator.LTE, FilterOperator.BTW];

export const adminOrganizationPaginationConfig: PaginateConfig<Organization> = {
  sortableColumns: ['id', 'created_at', 'updated_at', 'name', 'slug', 'status', 'type'],
  searchableColumns: ['name', 'slug', 'description'],
  defaultSortBy: [['created_at', 'DESC']],
  filterableColumns: {
    id: [FilterOperator.EQ, FilterOperator.IN],
    type: [FilterOperator.EQ, FilterOperator.IN],
    type_id: [FilterOperator.EQ, FilterOperator.IN, FilterOperator.NULL],
    status: [FilterOperator.EQ, FilterOperator.IN],
    is_verified: [FilterOperator.EQ],
    owner_id: [FilterOperator.EQ],
    created_at: DATE_FILTERS,
    deleted_at: [FilterOperator.NULL],
  },
  relations: ['owner'],
  withDeleted: true,
  maxLimit: 100,
};

/** The caller's own memberships, with the organization and role of each. */
export const myMembershipsPaginationConfig: PaginateConfig<OrganizationMember> = {
  sortableColumns: ['id', 'created_at', 'joined_at', 'role.rank', 'organization.name'],
  searchableColumns: ['organization.name', 'organization.slug'],
  defaultSortBy: [['joined_at', 'DESC']],
  filterableColumns: {
    role_id: [FilterOperator.EQ, FilterOperator.IN],
    status: [FilterOperator.EQ, FilterOperator.IN],
    'organization.type': [FilterOperator.EQ, FilterOperator.IN],
    'organization.status': [FilterOperator.EQ, FilterOperator.IN],
  },
  relations: ['organization', 'role'],
  maxLimit: 100,
};

export const organizationMemberPaginationConfig: PaginateConfig<OrganizationMember> = {
  sortableColumns: [
    'id',
    'created_at',
    'joined_at',
    'role.rank',
    'status',
    'user.full_name',
    'user.email',
  ],
  searchableColumns: ['user.full_name', 'user.email'],
  defaultSortBy: [['joined_at', 'DESC']],
  filterableColumns: {
    user_id: [FilterOperator.EQ, FilterOperator.IN],
    role_id: [FilterOperator.EQ, FilterOperator.IN],
    status: [FilterOperator.EQ, FilterOperator.IN],
    joined_at: DATE_FILTERS,
  },
  relations: ['user', 'role'],
  // Only what a fellow member needs to see about someone.
  select: [
    'id',
    'organization_id',
    'user_id',
    'role_id',
    'status',
    'joined_at',
    'created_at',
    'user.id',
    'user.full_name',
    'user.email',
    'role.id',
    'role.name',
    'role.label',
    'role.rank',
  ],
  maxLimit: 100,
};
