import { NumericTimestampedEntity } from 'src/database/base.entity';
import { Column, Entity } from 'typeorm';
import type { RoleScope } from '../types/users.types';

@Entity({
  name: 'roles',
})
export class Role extends NumericTimestampedEntity {
  @Column({ type: 'varchar', unique: true })
  name: string; // Unique identifier for the role, e.g., 'admin', 'user', etc.

  @Column({ type: 'varchar', unique: true })
  label: string | null; // Optional human-readable label for the role

  @Column({ type: 'text', nullable: true, select: false })
  description: string | null; // Optional description of the role

  @Column({ type: 'jsonb', default: [], nullable: true })
  permissions: string[] | null;

  @Column('text', { array: true, nullable: true, default: '{}' })
  scopes: RoleScope[] | null;

  @Column({ type: 'boolean', default: false })
  is_internal: boolean;

  // Seeded/core roles (super_admin, admin, ...) — protected from deletion,
  // in code (deleteRole) and hidden from the delete action in the UI.
  // Roles created afterwards via POST /users/roles are never system roles.
  @Column({ type: 'boolean', default: false })
  is_system: boolean;

  @Column({ type: 'int', default: 0 })
  level: number;

  // Virtual — populated by UsersService.attachRoleMemberCounts via a
  // grouped count over `user_roles`, not a real column.
  member_count?: number;
}
