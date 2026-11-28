import {
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Generated,
  PrimaryColumn,
} from 'typeorm';
import { int_transformer } from './transformers';

// Base with UUID
export abstract class BaseEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;
}

// Base with Numeric ID
export abstract class NumericBaseEntity {
  @Generated('increment') // handles auto-increment sequence
  @PrimaryColumn({
    type: 'bigint',
    transformer: int_transformer,
  })
  id: number;
}
// Timestamped base - extends UUID BaseEntity
export abstract class TimestampedEntity extends BaseEntity {
  @CreateDateColumn({
    type: 'timestamptz',
    default: () => 'CURRENT_TIMESTAMP',
    update: false,
  })
  created_at: Date;

  @UpdateDateColumn({
    type: 'timestamptz',
    default: () => 'CURRENT_TIMESTAMP',
    onUpdate: 'CURRENT_TIMESTAMP',
  })
  updated_at: Date;
}

// Numeric Timestamped base
export abstract class NumericTimestampedEntity extends NumericBaseEntity {
  @CreateDateColumn({
    type: 'timestamptz',
    default: () => 'CURRENT_TIMESTAMP',
    update: false,
  })
  created_at: Date;

  @UpdateDateColumn({
    type: 'timestamptz',
    default: () => 'CURRENT_TIMESTAMP',
    onUpdate: 'CURRENT_TIMESTAMP',
  })
  updated_at: Date;
}

// Soft delete base - extends UUID TimestampedEntity
export abstract class SoftDeleteEntity extends TimestampedEntity {
  @DeleteDateColumn({
    type: 'timestamptz',
    nullable: true,
  })
  deleted_at: Date | null;
}

// Numeric Soft delete base
export abstract class NumericSoftDeleteEntity extends NumericTimestampedEntity {
  @DeleteDateColumn({
    type: 'timestamptz',
    nullable: true,
  })
  deleted_at: Date | null;
}

// Full base with all features - UUID
export abstract class FullBaseEntity extends SoftDeleteEntity {}

// Full base with all features - Numeric
export abstract class NumericFullBaseEntity extends NumericSoftDeleteEntity {}
