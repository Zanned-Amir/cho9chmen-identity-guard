import { MigrationInterface, QueryRunner } from "typeorm";

export class AddOrganizationsAndInvitations1792167915255 implements MigrationInterface {
    name = 'AddOrganizationsAndInvitations1792167915255'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "organization_configs" ("id" BIGSERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "organization_id" bigint NOT NULL, "language" character varying(5) NOT NULL DEFAULT 'en', "timezone" character varying(64) NOT NULL DEFAULT 'UTC', "primary_color" character varying(7), "email_notifications_enabled" boolean NOT NULL DEFAULT true, "sms_notifications_enabled" boolean NOT NULL DEFAULT true, "metadata" jsonb, CONSTRAINT "REL_6975a4b07f5871041cd0d4c357" UNIQUE ("organization_id"), CONSTRAINT "PK_0e6129975214409ba4fb54579c0" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "organization_members" ("id" BIGSERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "organization_id" bigint NOT NULL, "user_id" bigint NOT NULL, "role_id" bigint NOT NULL, "status" character varying(20) NOT NULL DEFAULT 'active', "joined_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "uq_organization_member" UNIQUE ("organization_id", "user_id"), CONSTRAINT "PK_c2b39d5d072886a4d9c8105eb9a" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_organization_members_user" ON "organization_members" ("user_id") `);
        await queryRunner.query(`CREATE INDEX "idx_organization_members_role" ON "organization_members" ("role_id") `);
        await queryRunner.query(`CREATE TABLE "organizations" ("id" BIGSERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "name" character varying(100) NOT NULL, "slug" character varying(100) NOT NULL, "description" text, "type" character varying(50) NOT NULL DEFAULT 'default', "type_id" bigint, "status" character varying(20) NOT NULL DEFAULT 'active', "is_verified" boolean NOT NULL DEFAULT false, "owner_id" bigint NOT NULL, CONSTRAINT "UQ_9b7ca6d30b94fef571cff876884" UNIQUE ("name"), CONSTRAINT "UQ_963693341bd612aa01ddf3a4b68" UNIQUE ("slug"), CONSTRAINT "PK_6b031fcd0863e3f6b44230163f9" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_organizations_type_ref" ON "organizations" ("type", "type_id") WHERE "type_id" IS NOT NULL`);
        await queryRunner.query(`CREATE TABLE "organization_roles" ("id" BIGSERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "organization_id" bigint, "name" character varying(50) NOT NULL, "label" character varying(100) NOT NULL, "description" text, "permissions" jsonb NOT NULL DEFAULT '[]', "rank" integer NOT NULL, "is_system" boolean NOT NULL DEFAULT false, CONSTRAINT "PK_c259f80f8cdc0877e9eabe3e632" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_organization_roles_org_name" ON "organization_roles" ("organization_id", "name") WHERE "organization_id" IS NOT NULL`);
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_organization_roles_builtin_name" ON "organization_roles" ("name") WHERE "organization_id" IS NULL`);
        await queryRunner.query(`CREATE TABLE "invitations" ("id" BIGSERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "email" character varying(255) NOT NULL, "target_type" character varying(50) NOT NULL, "target_id" bigint NOT NULL, "user_id" bigint, "inviter_id" bigint, "role_id" bigint, "token_hash" character varying(64) NOT NULL, "status" character varying(20) NOT NULL DEFAULT 'pending', "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, "resolved_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "UQ_872ac94a64b3d44fc4b554780cd" UNIQUE ("token_hash"), CONSTRAINT "PK_5dec98cfdfd562e4ad3648bbb07" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_invitations_email" ON "invitations" ("email") `);
        await queryRunner.query(`CREATE INDEX "idx_invitations_user" ON "invitations" ("user_id") `);
        await queryRunner.query(`CREATE INDEX "idx_invitations_target" ON "invitations" ("target_type", "target_id") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_invitations_pending" ON "invitations" ("email", "target_type", "target_id") WHERE "status" = 'pending'`);
        await queryRunner.query(`CREATE TABLE "organization_requests" ("id" BIGSERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "requester_id" bigint NOT NULL, "name" character varying(100) NOT NULL, "slug" character varying(100) NOT NULL, "description" text, "language" character varying(5) NOT NULL DEFAULT 'en', "timezone" character varying(64) NOT NULL DEFAULT 'UTC', "details" jsonb NOT NULL DEFAULT '{}', "status" character varying(20) NOT NULL DEFAULT 'pending', "review_note" text, "reviewed_by_id" bigint, "reviewed_at" TIMESTAMP WITH TIME ZONE, "organization_id" bigint, CONSTRAINT "PK_e883e65f0e0334e0cdcee739726" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_organization_requests_status" ON "organization_requests" ("status") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_organization_requests_pending_slug" ON "organization_requests" ("slug") WHERE "status" = 'pending'`);
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_organization_requests_pending_requester" ON "organization_requests" ("requester_id") WHERE "status" = 'pending'`);
        await queryRunner.query(`ALTER TABLE "organization_configs" ADD CONSTRAINT "FK_6975a4b07f5871041cd0d4c357b" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "organization_members" ADD CONSTRAINT "FK_7062a4fbd9bab22ffd918e5d3d9" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "organization_members" ADD CONSTRAINT "FK_89bde91f78d36ca41e9515d91c6" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "organization_members" ADD CONSTRAINT "FK_5af5b0cc7f3012e9eb45d3df350" FOREIGN KEY ("role_id") REFERENCES "organization_roles"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "organizations" ADD CONSTRAINT "FK_e08c0b40ce104f44edf060126fe" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "organization_roles" ADD CONSTRAINT "FK_f64903b60a78457e18be19fb74f" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "invitations" ADD CONSTRAINT "FK_fecdffec754fa4d5cea98709776" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "invitations" ADD CONSTRAINT "FK_9752bd6630e9c8a1e1b046b43e7" FOREIGN KEY ("inviter_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "invitations" ADD CONSTRAINT "FK_e4950c4d6aa2236f5213538e01a" FOREIGN KEY ("role_id") REFERENCES "organization_roles"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "organization_requests" ADD CONSTRAINT "FK_fb69951d8d2b62e463bab39ca1a" FOREIGN KEY ("requester_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "organization_requests" ADD CONSTRAINT "FK_c4c02fccb9f41cadd494a3a6ba6" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "organization_requests" ADD CONSTRAINT "FK_6fc161edc9e6b8b637932d434ce" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "organization_requests" DROP CONSTRAINT "FK_6fc161edc9e6b8b637932d434ce"`);
        await queryRunner.query(`ALTER TABLE "organization_requests" DROP CONSTRAINT "FK_c4c02fccb9f41cadd494a3a6ba6"`);
        await queryRunner.query(`ALTER TABLE "organization_requests" DROP CONSTRAINT "FK_fb69951d8d2b62e463bab39ca1a"`);
        await queryRunner.query(`ALTER TABLE "invitations" DROP CONSTRAINT "FK_e4950c4d6aa2236f5213538e01a"`);
        await queryRunner.query(`ALTER TABLE "invitations" DROP CONSTRAINT "FK_9752bd6630e9c8a1e1b046b43e7"`);
        await queryRunner.query(`ALTER TABLE "invitations" DROP CONSTRAINT "FK_fecdffec754fa4d5cea98709776"`);
        await queryRunner.query(`ALTER TABLE "organization_roles" DROP CONSTRAINT "FK_f64903b60a78457e18be19fb74f"`);
        await queryRunner.query(`ALTER TABLE "organizations" DROP CONSTRAINT "FK_e08c0b40ce104f44edf060126fe"`);
        await queryRunner.query(`ALTER TABLE "organization_members" DROP CONSTRAINT "FK_5af5b0cc7f3012e9eb45d3df350"`);
        await queryRunner.query(`ALTER TABLE "organization_members" DROP CONSTRAINT "FK_89bde91f78d36ca41e9515d91c6"`);
        await queryRunner.query(`ALTER TABLE "organization_members" DROP CONSTRAINT "FK_7062a4fbd9bab22ffd918e5d3d9"`);
        await queryRunner.query(`ALTER TABLE "organization_configs" DROP CONSTRAINT "FK_6975a4b07f5871041cd0d4c357b"`);
        await queryRunner.query(`DROP INDEX "public"."uq_organization_requests_pending_requester"`);
        await queryRunner.query(`DROP INDEX "public"."uq_organization_requests_pending_slug"`);
        await queryRunner.query(`DROP INDEX "public"."idx_organization_requests_status"`);
        await queryRunner.query(`DROP TABLE "organization_requests"`);
        await queryRunner.query(`DROP INDEX "public"."uq_invitations_pending"`);
        await queryRunner.query(`DROP INDEX "public"."idx_invitations_target"`);
        await queryRunner.query(`DROP INDEX "public"."idx_invitations_user"`);
        await queryRunner.query(`DROP INDEX "public"."idx_invitations_email"`);
        await queryRunner.query(`DROP TABLE "invitations"`);
        await queryRunner.query(`DROP INDEX "public"."uq_organization_roles_builtin_name"`);
        await queryRunner.query(`DROP INDEX "public"."uq_organization_roles_org_name"`);
        await queryRunner.query(`DROP TABLE "organization_roles"`);
        await queryRunner.query(`DROP INDEX "public"."uq_organizations_type_ref"`);
        await queryRunner.query(`DROP TABLE "organizations"`);
        await queryRunner.query(`DROP INDEX "public"."idx_organization_members_role"`);
        await queryRunner.query(`DROP INDEX "public"."idx_organization_members_user"`);
        await queryRunner.query(`DROP TABLE "organization_members"`);
        await queryRunner.query(`DROP TABLE "organization_configs"`);
    }

}
