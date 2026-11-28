import { FilterOperator, type PaginateConfig } from 'nestjs-paginate';
import type { Role } from '../entities/role.entity';
import type { UserAddress } from '../entities/user-address.entity';
import type { User } from '../entities/user.entity';
export const usersPaginateConfig: PaginateConfig<User> = {
  sortableColumns: [
    'id',
    'email',
    'full_name',
    'status',
    'is_verified',
    'is_m2fa_enabled',
    'last_login_at',
    'created_at',
    'updated_at',
    'deleted_at',
  ],
  searchableColumns: ['email', 'full_name', 'phone_number'],
  defaultSortBy: [['id', 'ASC']],
  filterableColumns: {
    id: [FilterOperator.EQ, FilterOperator.IN],
    email: [FilterOperator.EQ, FilterOperator.ILIKE],
    phone_number: [FilterOperator.EQ, FilterOperator.ILIKE],
    status: [FilterOperator.EQ, FilterOperator.IN],
    is_verified: [FilterOperator.EQ],
    is_m2fa_enabled: [FilterOperator.EQ],
    password_reset_required: [FilterOperator.EQ],
    last_login_at: [FilterOperator.GTE, FilterOperator.LTE, FilterOperator.BTW],
    suspended_at: [FilterOperator.GTE, FilterOperator.LTE, FilterOperator.BTW],
    suspension_ends_at: [FilterOperator.GTE, FilterOperator.LTE, FilterOperator.BTW],
    created_at: [FilterOperator.GTE, FilterOperator.LTE, FilterOperator.BTW],
    updated_at: [FilterOperator.GTE, FilterOperator.LTE, FilterOperator.BTW],
    deleted_at: [FilterOperator.GTE, FilterOperator.LTE, FilterOperator.BTW],
    full_name: [FilterOperator.ILIKE, FilterOperator.EQ],
  },
  maxLimit: 100,
};

export const userAddressPaginateConfig: PaginateConfig<UserAddress> = {
  sortableColumns: ['id', 'created_at', 'updated_at'],
  searchableColumns: ['address_line1', 'address_line2', 'full_name'],
  defaultSortBy: [['id', 'ASC']],
  filterableColumns: {
    id: [FilterOperator.EQ, FilterOperator.IN],
    user_id: [FilterOperator.EQ],
    is_default: [FilterOperator.EQ],
    created_at: [FilterOperator.GTE, FilterOperator.LTE, FilterOperator.BTW],
    updated_at: [FilterOperator.GTE, FilterOperator.LTE, FilterOperator.BTW],
    deleted_at: [FilterOperator.GTE, FilterOperator.LTE, FilterOperator.BTW],
  },
};

export const rolesPaginateConfig: PaginateConfig<Role> = {
  sortableColumns: ['id', 'name', 'created_at', 'updated_at'],
  searchableColumns: ['name'],
  defaultSortBy: [['name', 'ASC']],
  filterableColumns: {
    id: [FilterOperator.EQ, FilterOperator.IN],
    name: [FilterOperator.EQ, FilterOperator.ILIKE, FilterOperator.IN],
    is_internal: [FilterOperator.EQ],
    is_system: [FilterOperator.EQ],
    created_at: [FilterOperator.GTE, FilterOperator.LTE, FilterOperator.BTW],
    updated_at: [FilterOperator.GTE, FilterOperator.LTE, FilterOperator.BTW],
  },
  maxLimit: 100,
};
