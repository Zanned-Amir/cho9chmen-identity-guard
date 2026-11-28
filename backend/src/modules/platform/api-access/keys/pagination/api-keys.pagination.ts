import { FilterOperator, type PaginateConfig } from 'nestjs-paginate';
import { ApiKey } from '../../entities/api-key.entity';

/**
 * The admin list of API keys.
 *
 * `last_used_at` is sortable on purpose: it is the field moderation
 * actually runs on — sorting by it is how you find the dormant keys that
 * are safe to revoke, and the busiest ones worth watching.
 *
 * Newest first by default, matching every other admin list in the
 * backoffice.
 */
export const apiKeysPaginationConfig: PaginateConfig<ApiKey> = {
  sortableColumns: [
    'created_at',
    'label',
    'status',
    'last_used_at',
    'expires_at',
  ],
  searchableColumns: ['label', 'display_prefix'],
  defaultSortBy: [['created_at', 'DESC']],
  filterableColumns: {
    status: [FilterOperator.EQ, FilterOperator.IN],
    environment: [FilterOperator.EQ],
    last_used_at: [FilterOperator.GTE, FilterOperator.LTE, FilterOperator.NULL],
    expires_at: [FilterOperator.GTE, FilterOperator.LTE, FilterOperator.NULL],
  },
  maxLimit: 100,
  defaultLimit: 25,
  // Never the secret hashes. They are not usable as credentials, but
  // publishing them would hand an attacker an offline target for nothing.
  select: [
    'id',
    'key_id',
    'label',
    'display_prefix',
    'environment',
    'permissions',
    'status',
    'expires_at',
    'allowed_ips',
    'last_used_at',
    'last_used_ip',
    'revoked_at',
    'revoked_reason',
    'created_at',
  ],
};
