import { NumericTimestampedEntity } from 'src/database/base.entity';
import { bigint_transformer } from 'src/database/transformers';
import { Column, Entity } from 'typeorm';
import { type EntityType } from '../types/files.types';

@Entity('files')
export class FileReference extends NumericTimestampedEntity {
  @Column({ type: 'varchar' })
  file_name: string;

  @Column({ type: 'varchar', default: 'unknown' })
  entity_type: EntityType;

  @Column({ type: 'varchar', nullable: true })
  entity_id: string;

  @Column({ type: 'varchar' })
  original_name: string;

  @Column({ type: 'varchar' })
  path: string;

  @Column({ type: 'varchar' })
  content_type: string;

  @Column({ type: 'boolean', default: false })
  is_public: boolean;

  @Column({ type: 'bigint', transformer: bigint_transformer })
  size_bytes: number;

  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, any>;
}
