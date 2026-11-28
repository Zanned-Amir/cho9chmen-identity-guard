import * as fs from 'fs';
import * as path from 'path';
import * as bcrypt from 'bcrypt';
import { config } from 'dotenv';
import { DataSource, IsNull, type Repository } from 'typeorm';

import { SALT_ROUNDS } from 'src/modules/identity/auth/constant/auth.constant';
import { SlaPolicy } from 'src/modules/helpdesk/entities/sla-policy.entity';
import type { TicketPriority } from 'src/modules/helpdesk/helpdesk.types';
import { OrganizationRole } from 'src/modules/identity/organization/entities/organization-role.entity';
import {
  BUILT_IN_ORGANIZATION_ROLE,
  ORGANIZATION_PERMISSIONS,
  OWNER_ROLE_RANK,
} from 'src/modules/identity/organization/types/organization.types';
import { TeamMember } from 'src/modules/identity/teams/entities/team-member.entity';
import { Team } from 'src/modules/identity/teams/entities/team.entity';
import {
  TEAM_MEMBER_ROLE,
  type TeamMemberRole,
} from 'src/modules/identity/teams/types/team-member.type';
import { Role } from 'src/modules/identity/users/entities/role.entity';
import { UserSettings } from 'src/modules/identity/users/entities/user-settings.entity';
import { User } from 'src/modules/identity/users/entities/user.entity';
import {
  type RoleScope,
  SETTINGS_LANGUAGE,
  SETTINGS_THEME,
} from 'src/modules/identity/users/types/users.types';

config({ path: path.resolve(__dirname, '../../../.env') });

interface SeedRole {
  label: string;
  name: string;
  permissions: string[];
  level?: number;
  scopes?: RoleScope[];
  is_internal?: boolean;
  is_system?: boolean;
}

interface SeedSlaPolicy {
  name: string;
  priority: TicketPriority;
  team: string | null;
  first_response_minutes: number;
  resolution_minutes: number;
}

interface SeedOrganizationRole {
  name: string;
  label: string;
  description?: string;
  rank: number;
  permissions: string[];
}

interface SeedUserTeam {
  slug: string;
  role?: TeamMemberRole;
  is_active?: boolean;
}

interface SeedUser {
  email: string;
  password: string;
  full_name: string;
  phone_number?: string;
  is_verified?: boolean;
  status?: string;
  roles: string[];
  teams?: SeedUserTeam[];
  // A dev/demo convenience account (checked-in, publicly-known password) —
  // never created on a production database. See seedUsers() below.
  is_test?: boolean;
}

interface SeedTeam {
  name: string;
  slug: string;
  description?: string;
  is_active?: boolean;
}

export class DatabaseSeeder {
  constructor(private dataSource: DataSource) {}

  private loadJsonFile<T = any>(filename: string): T[] {
    const filePath = path.join(__dirname, 'data', filename);
    const fileContent = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(fileContent) as T[];
  }

  private shouldSkipTestRow(row: { is_test?: boolean }): boolean {
    return process.env.NODE_ENV === 'production' && row.is_test === true;
  }

  async seedRoles(): Promise<void> {
    console.log('🌱 Starting role seeding...');
    const roleRepository = this.dataSource.getRepository(Role);
    const rolesData = this.loadJsonFile<SeedRole>('roles.json');

    for (const roleData of rolesData) {
      const existingRole = await roleRepository.findOne({
        where: { name: roleData.name },
      });

      if (existingRole) {
        existingRole.permissions = roleData.permissions;
        existingRole.label = roleData.label ?? null;
        existingRole.level = roleData.level ?? 0;
        existingRole.scopes = roleData.scopes ?? null;
        existingRole.is_internal = roleData.is_internal ?? false;
        existingRole.is_system = roleData.is_system ?? false;
        await roleRepository.save(existingRole);
        console.log(
          `✅ Updated role: ${roleData.name} (level: ${existingRole.level}, scopes: ${existingRole.scopes?.join(', ') || 'none'})`,
        );
      } else {
        const newRole = roleRepository.create({
          name: roleData.name,
          label: roleData.label ?? null,
          permissions: roleData.permissions,
          level: roleData.level ?? 0,
          scopes: roleData.scopes ?? null,
          is_internal: roleData.is_internal ?? false,
          is_system: roleData.is_system ?? false,
        });
        await roleRepository.save(newRole);
        console.log(
          `✨ Created new role: ${roleData.name} (level: ${newRole.level}, scopes: ${newRole.scopes?.join(', ') || 'none'})`,
        );
      }
    }

    console.log('✓ Role seeding completed\n');
  }

  /**
   * The default roles every organization has (organization_id NULL),
   * from organization-roles.json. Upserts by name and replaces
   * permissions, like seedRoles. owner/admin/member are required — the
   * code assigns them — and any extra entry becomes one more default.
   */
  async seedOrganizationRoles(): Promise<void> {
    console.log('🌱 Starting organization role seeding...');
    const repository = this.dataSource.getRepository(OrganizationRole);
    const rolesData = this.loadJsonFile<SeedOrganizationRole>('organization-roles.json');

    this.validateOrganizationRoles(rolesData);

    for (const roleData of rolesData) {
      const existing = await repository.findOne({
        where: { name: roleData.name, organization_id: IsNull() },
      });
      const role = existing ?? repository.create({ name: roleData.name, organization_id: null });
      Object.assign(role, {
        label: roleData.label,
        description: roleData.description ?? null,
        rank: roleData.rank,
        permissions: roleData.permissions,
        is_system: true,
      });
      await repository.save(role);
      console.log(
        `${existing ? '✅ Updated' : '✨ Created'} organization role: ${roleData.name} (rank: ${roleData.rank})`,
      );
    }

    console.log('✓ Organization role seeding completed\n');
  }

  private validateOrganizationRoles(rolesData: SeedOrganizationRole[]): void {
    const errors: string[] = [];
    const known = new Set<string>(ORGANIZATION_PERMISSIONS);
    const names = rolesData.map((r) => r.name);

    for (const required of Object.values(BUILT_IN_ORGANIZATION_ROLE)) {
      if (!names.includes(required)) errors.push(`missing required role "${required}"`);
    }
    for (const role of rolesData) {
      if (names.filter((n) => n === role.name).length > 1) {
        errors.push(`duplicate role "${role.name}"`);
      }
      const isOwner = role.name === BUILT_IN_ORGANIZATION_ROLE.OWNER;
      const rankOk = isOwner
        ? role.rank === OWNER_ROLE_RANK
        : role.rank >= 1 && role.rank < OWNER_ROLE_RANK;
      if (!rankOk) {
        errors.push(
          `"${role.name}" rank must be ${isOwner ? OWNER_ROLE_RANK : `between 1 and ${OWNER_ROLE_RANK - 1}`}`,
        );
      }
      const unknown = role.permissions.filter((p) => !known.has(p));
      if (unknown.length) {
        errors.push(`"${role.name}" has unknown permissions: ${unknown.join(', ')}`);
      }
    }

    if (errors.length) {
      throw new Error(
        `organization-roles.json is invalid:\n  - ${[...new Set(errors)].join('\n  - ')}`,
      );
    }
  }

  /**
   * Default SLA policies (sla-policies.json), upserted by priority + team.
   * Runs after seedTeams: team-specific ones refer to teams by slug.
   */
  async seedSlaPolicies(): Promise<void> {
    console.log('🌱 Starting SLA policy seeding...');
    const policies = this.dataSource.getRepository(SlaPolicy);
    const teams = this.dataSource.getRepository(Team);
    const rows = this.loadJsonFile<SeedSlaPolicy>('sla-policies.json');

    for (const row of rows) {
      const team = row.team ? await teams.findOne({ where: { slug: row.team } }) : null;
      if (row.team && !team) {
        console.log(`⚠️  Skipped SLA policy "${row.name}": team '${row.team}' not found`);
        continue;
      }
      const team_id = team?.id ?? null;
      const existing = await policies.findOne({
        where: { priority: row.priority, team_id: team_id ?? IsNull() },
      });
      const policy = existing ?? policies.create({ priority: row.priority, team_id });
      Object.assign(policy, {
        name: row.name,
        first_response_minutes: row.first_response_minutes,
        resolution_minutes: row.resolution_minutes,
        is_active: true,
      });
      await policies.save(policy);
      console.log(`${existing ? '✅ Updated' : '✨ Created'} SLA policy: ${row.name}`);
    }
    console.log('✓ SLA policy seeding completed\n');
  }

  async seedTeams(): Promise<void> {
    console.log('🌱 Starting team seeding...');
    const teamRepository = this.dataSource.getRepository(Team);
    const teamsData = this.loadJsonFile<SeedTeam>('teams.json');

    for (const teamData of teamsData) {
      const existingTeam = await teamRepository.findOne({
        where: [{ name: teamData.name }, { slug: teamData.slug }],
      });

      if (existingTeam) {
        existingTeam.name = teamData.name;
        existingTeam.slug = teamData.slug;
        existingTeam.description = teamData.description ?? null;
        existingTeam.is_active = teamData.is_active ?? true;
        await teamRepository.save(existingTeam);
        console.log(`✅ Updated team: ${teamData.slug}`);
      } else {
        const newTeam = teamRepository.create({
          name: teamData.name,
          slug: teamData.slug,
          description: teamData.description ?? null,
          is_active: teamData.is_active ?? true,
        });
        await teamRepository.save(newTeam);
        console.log(`✨ Created new team: ${teamData.slug}`);
      }
    }

    console.log('✓ Team seeding completed\n');
  }

  async seedUsers(forceUpdate = false): Promise<void> {
    console.log('🌱 Starting user seeding...');
    const userRepository = this.dataSource.getRepository(User);
    const roleRepository = this.dataSource.getRepository(Role);
    const userSettingsRepository = this.dataSource.getRepository(UserSettings);
    const teamRepository = this.dataSource.getRepository(Team);
    const teamMemberRepository = this.dataSource.getRepository(TeamMember);
    const usersData = this.loadJsonFile<SeedUser>('users.json');

    for (const userData of usersData) {
      // users.json is checked into the repo — its passwords are public.
      // Fine for a local/staging convenience login, not something a real
      // deployment should ever end up with a super_admin account for.
      if (this.shouldSkipTestRow(userData)) {
        console.log(`⏭️  Skipping test user in production: ${userData.email}`);
        continue;
      }

      const existingUser = await userRepository.findOne({
        where: { email: userData.email },
        relations: ['roles', 'team_memberships'],
      });

      if (existingUser) {
        if (forceUpdate) {
          if (userData.roles && userData.roles.length > 0) {
            const roles = await roleRepository.find({
              where: userData.roles.map((roleName) => ({ name: roleName })),
            });
            // Explicit add/remove on the join table: save() with a
            // replaced `roles` array re-inserts existing user_roles rows.
            await userRepository
              .createQueryBuilder()
              .relation(User, 'roles')
              .of(existingUser.id)
              .addAndRemove(
                roles.map((role) => role.id),
                (existingUser.roles ?? []).map((role) => role.id),
              );
          }

          await this.syncUserTeams(
            existingUser.id,
            userData.teams ?? [],
            teamRepository,
            teamMemberRepository,
          );

          console.log(`🔄 Force updated user: ${userData.email}`);
        } else {
          console.log(`⏭️  Skipping existing user: ${userData.email}`);
        }
      } else {
        const hashedPassword = await bcrypt.hash(
          userData.password,
          SALT_ROUNDS,
        );

        const roles = await roleRepository.find({
          where: userData.roles.map((roleName) => ({ name: roleName })),
        });

        if (roles.length === 0) {
          console.warn(
            `⚠️  No roles found for user ${userData.email}. Creating user without roles.`,
          );
        }

        const newUser = userRepository.create({
          email: userData.email,
          password: hashedPassword,
          full_name: userData.full_name,
          phone_number: userData.phone_number || null,
          is_verified: userData.is_verified ?? true,
          status: userData.status || 'active',
          roles: roles.length > 0 ? roles : [],
        });

        try {
          const savedUser = await userRepository.save(newUser);

          const userSettings = userSettingsRepository.create({
            user_id: savedUser.id,
            theme: SETTINGS_THEME.light,
            language: SETTINGS_LANGUAGE.en,
            notifications_enabled: true,
          });
          await userSettingsRepository.save(userSettings);

          await this.syncUserTeams(
            savedUser.id,
            userData.teams ?? [],
            teamRepository,
            teamMemberRepository,
          );

          console.log(`✨ Created new user: ${userData.email}`);
        } catch (error) {
          const isDuplicateConstraintError =
            error instanceof Error &&
            'code' in error &&
            (error as { code?: string }).code === '23505';

          if (isDuplicateConstraintError) {
            console.warn(
              `⚠️  User ${userData.email} already exists; skipping duplicate insert.`,
            );
            continue;
          }

          throw error;
        }
      }
    }

    console.log('✓ User seeding completed\n');
  }

  private async syncUserTeams(
    userId: number,
    teams: SeedUserTeam[],
    teamRepository: Repository<Team>,
    teamMemberRepository: Repository<TeamMember>,
  ): Promise<void> {
    for (const teamInput of teams) {
      const team = await teamRepository.findOne({
        where: { slug: teamInput.slug },
      });

      if (!team) {
        console.warn(
          `⚠️  Team with slug '${teamInput.slug}' not found. Skipping membership for user #${userId}.`,
        );
        continue;
      }

      const existingMembership = await teamMemberRepository.findOne({
        where: { team_id: team.id, user_id: userId },
      });

      if (existingMembership) {
        existingMembership.role = teamInput.role ?? TEAM_MEMBER_ROLE.MEMBER;
        existingMembership.is_active = teamInput.is_active ?? true;
        await teamMemberRepository.save(existingMembership);
      } else {
        const membership = teamMemberRepository.create({
          team_id: team.id,
          user_id: userId,
          role: teamInput.role ?? TEAM_MEMBER_ROLE.MEMBER,
          is_active: teamInput.is_active ?? true,
        });
        await teamMemberRepository.save(membership);
      }
    }
  }

  /**
   * Executes src/combined.sql (produced by `npm run combine:sql` from every
   * .sql file under src/database/sql/ — sequences, triggers, anything
   * TypeORM's migration:generate can't diff on its own) against the
   * database. Not part of `run()`: this is hand-maintained SQL, not seed
   * data, so it's a separate opt-in step.
   */
  async runCombinedSql(): Promise<void> {
    const combinedSqlPath = path.join(__dirname, '..', '..', 'combined.sql');

    if (!fs.existsSync(combinedSqlPath)) {
      throw new Error(
        `${combinedSqlPath} not found. Run "npm run combine:sql" first.`,
      );
    }

    console.log(`🌱 Running combined.sql...`);
    const sql = fs.readFileSync(combinedSqlPath, 'utf-8');
    await this.dataSource.query(sql);
    console.log('✓ Combined SQL executed successfully\n');
  }

  async run(forceUpdateUsers = false): Promise<void> {
    try {
      console.log('\n========================================');
      console.log('   🚀 DATABASE SEEDING STARTED');
      console.log('========================================\n');

      if (forceUpdateUsers) {
        console.log('⚠️  Force update mode: existing users WILL be updated\n');
      }

      await this.seedRoles();
      await this.seedOrganizationRoles();
      await this.seedTeams();
      await this.seedSlaPolicies();
      await this.seedUsers(forceUpdateUsers);

      console.log('========================================');
      console.log('   ✅ DATABASE SEEDING COMPLETED');
      console.log('========================================\n');
    } catch (error) {
      console.error('❌ Seeding failed:', error);
      throw error;
    }
  }

  async updateRolePermissions(
    roleName: string,
    permissions: string[],
  ): Promise<void> {
    const roleRepository = this.dataSource.getRepository(Role);
    const role = await roleRepository.findOne({
      where: { name: roleName },
    });

    if (!role) {
      throw new Error(`Role '${roleName}' not found`);
    }

    const mergedPermissions = Array.from(
      new Set([...(role.permissions || []), ...permissions]),
    );
    role.permissions = mergedPermissions;
    await roleRepository.save(role);
    console.log(`✅ Updated permissions for role: ${roleName}`);
  }

  async assignRolesToUser(
    userEmail: string,
    roleNames: string[],
  ): Promise<void> {
    const userRepository = this.dataSource.getRepository(User);
    const roleRepository = this.dataSource.getRepository(Role);

    const user = await userRepository.findOne({
      where: { email: userEmail },
      relations: ['roles'],
    });

    if (!user) {
      throw new Error(`User '${userEmail}' not found`);
    }

    const roles = await roleRepository.find({
      where: roleNames.map((roleName) => ({ name: roleName })),
    });

    user.roles = roles;
    await userRepository.save(user);
    console.log(`✅ Assigned roles to user: ${userEmail}`);
  }

  async removeRoleFromUser(userEmail: string, roleName: string): Promise<void> {
    const userRepository = this.dataSource.getRepository(User);

    const user = await userRepository.findOne({
      where: { email: userEmail },
      relations: ['roles'],
    });

    if (!user) {
      throw new Error(`User '${userEmail}' not found`);
    }

    user.roles = user.roles.filter((role) => role.name !== roleName);
    await userRepository.save(user);
    console.log(`✅ Removed role '${roleName}' from user: ${userEmail}`);
  }

  async listRoles(): Promise<void> {
    const roleRepository = this.dataSource.getRepository(Role);
    const roles = await roleRepository.find();

    console.log('\n📋 Available Roles:\n');
    for (const role of roles) {
      console.log(`Role: ${role.name}`);
      console.log('Permissions:', JSON.stringify(role.permissions, null, 2));
      console.log('---');
    }
  }

  async listUsers(): Promise<void> {
    const userRepository = this.dataSource.getRepository(User);
    const users = await userRepository.find({ relations: ['roles'] });

    console.log('\n👥 Seeded Users:\n');
    for (const user of users) {
      console.log(`Email: ${user.email}`);
      console.log(`Name: ${user.full_name}`);
      console.log(`Roles: ${user.roles.map((r) => r.name).join(', ')}`);
      console.log(`Status: ${user.status}`);
      console.log('---');
    }
  }

}

if (require.main === module) {
  const AppDataSource = new DataSource({
    type: 'postgres',
    host: process.env.DATABASE_HOST || 'localhost',
    port: Number.parseInt(process.env.DATABASE_PORT || '5432'),
    username: process.env.DATABASE_USER || 'postgres',
    password: process.env.DATABASE_PASSWORD || 'postgres',
    database: process.env.DATABASE_NAME || 'backend_db',
    entities: ['src/modules/**/*.entity.ts', 'src/modules/**/*.entity.js'],
    migrations: ['src/migrations/*.ts', 'src/migrations/*.js'],
    synchronize: false,
    logging: false,
  });

  AppDataSource.initialize()
    .then(async (dataSource) => {
      const seeder = new DatabaseSeeder(dataSource);
      const command = process.argv[2];
      const forceFlag = process.argv.includes('--force');

      try {
        switch (command) {
          case 'seed':
            await seeder.run(forceFlag);
            break;
          case 'seed-roles':
            await seeder.seedRoles();
            break;
          case 'seed-organization-roles':
            await seeder.seedOrganizationRoles();
            break;
          case 'seed-sla-policies':
            await seeder.seedSlaPolicies();
            break;
          case 'seed-teams':
            await seeder.seedTeams();
            break;
          case 'run-sql':
            await seeder.runCombinedSql();
            break;
          case 'list-roles':
            await seeder.listRoles();
            break;
          case 'list-users':
            await seeder.listUsers();
            break;
          case 'update-role':
            const roleName = process.argv[3];
            const permissionsStr = process.argv[4] || '';
            const permissions = permissionsStr
              .split(',')
              .map((p) => p.trim())
              .filter(Boolean);
            await seeder.updateRolePermissions(roleName, permissions);
            break;
          default:
            console.log(`
Usage: npx ts-node src/database/seed/index.ts <command> [options]

Commands:
  seed                                - Run full database seed (roles, organization roles, teams, users)
                                        Options: --force (re-sync roles/teams of existing users)
  seed-roles                          - Re-sync every role's permissions/label/level from roles.json
                                        Upserts by name — replaces permissions, doesn't merge, so a
                                        removed permission actually disappears (unlike update-role below)
  seed-organization-roles             - Re-sync the default organization roles from organization-roles.json
  seed-sla-policies                   - Re-sync helpdesk SLA policies from sla-policies.json
  seed-teams                          - Seed teams only
  run-sql                             - Run src/combined.sql (from "npm run combine:sql") against the database
  list-roles                          - List all roles
  list-users                          - List all users
  update-role <name> <permissions>    - Add permissions to role
`);
        }
      } finally {
        await dataSource.destroy();
      }
    })
    .catch((error) => {
      console.error('DataSource initialization failed:', error);
      process.exit(1);
    });
}

export default DatabaseSeeder;
