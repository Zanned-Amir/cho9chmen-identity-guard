import { FilterOperator, PaginateConfig } from 'nestjs-paginate';
import { Team } from '../entities/team.entity';
import { TeamMember } from '../entities/team-member.entity';

export const teamsPaginateConfig: PaginateConfig<Team> = {
  sortableColumns: [
    'id',
    'name',
    'slug',
    'created_at',
    'updated_at',
    'deleted_at',
  ],
  searchableColumns: ['name', 'slug', 'description'],
  defaultSortBy: [['created_at', 'DESC']],
  defaultLimit: 20,
  maxLimit: 100,
  filterableColumns: {
    id: [FilterOperator.EQ, FilterOperator.IN],
    name: [FilterOperator.EQ, FilterOperator.ILIKE],
    slug: [FilterOperator.EQ, FilterOperator.ILIKE],
    is_active: [FilterOperator.EQ],
    created_at: [FilterOperator.GTE, FilterOperator.LTE],
    updated_at: [FilterOperator.GTE, FilterOperator.LTE],
    deleted_at: [FilterOperator.GTE, FilterOperator.LTE],
  },
};

export const teamMembersPaginateConfig: PaginateConfig<TeamMember> = {
  sortableColumns: [
    'id',
    'team_id',
    'user_id',
    'role',
    'created_at',
    'updated_at',
    'deleted_at',
  ],
  searchableColumns: [],
  defaultSortBy: [['created_at', 'DESC']],
  defaultLimit: 20,
  maxLimit: 100,
  relations: ['team', 'user'],
  filterableColumns: {
    id: [FilterOperator.EQ, FilterOperator.IN],
    team_id: [FilterOperator.EQ, FilterOperator.IN],
    user_id: [FilterOperator.EQ, FilterOperator.IN],
    role: [FilterOperator.EQ, FilterOperator.IN],
    is_active: [FilterOperator.EQ],
    created_at: [FilterOperator.GTE, FilterOperator.LTE],
    updated_at: [FilterOperator.GTE, FilterOperator.LTE],
    deleted_at: [FilterOperator.GTE, FilterOperator.LTE],
  },
};
