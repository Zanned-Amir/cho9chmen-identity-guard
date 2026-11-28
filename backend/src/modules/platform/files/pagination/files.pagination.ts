import { FilterOperator, type PaginateConfig } from 'nestjs-paginate';
import type { FileReference } from '../entities/file.entity';

export const filesPaginationConfig: PaginateConfig<FileReference> = {
  sortableColumns: ['created_at', 'updated_at'],
  searchableColumns: ['file_name', 'original_name', 'content_type'],
  defaultSortBy: [['created_at', 'DESC']],
  filterableColumns: {
    id: [FilterOperator.EQ],
    entity_id: [FilterOperator.EQ, FilterOperator.ILIKE],
    entity_type: [FilterOperator.EQ, FilterOperator.ILIKE],
    file_name: [FilterOperator.EQ, FilterOperator.ILIKE],
    content_type: [FilterOperator.EQ, FilterOperator.ILIKE],
    size_bytes: [FilterOperator.EQ, FilterOperator.GTE, FilterOperator.LTE],
    created_at: [
      FilterOperator.EQ,
      FilterOperator.GTE,
      FilterOperator.LTE,
      FilterOperator.BTW,
    ],
  },
  maxLimit: 100,
  relations: [],
};
