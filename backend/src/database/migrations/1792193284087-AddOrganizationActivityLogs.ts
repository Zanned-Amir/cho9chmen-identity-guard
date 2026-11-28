import { MigrationInterface, QueryRunner } from "typeorm";

export class AddOrganizationActivityLogs1792193284087 implements MigrationInterface {
    name = 'AddOrganizationActivityLogs1792193284087'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "organization_activity_logs" ("id" BIGSERIAL NOT NULL, "organization_id" bigint NOT NULL, "action" character varying(50) NOT NULL, "actor_id" bigint, "metadata" jsonb, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_f354f02dc47c19d763fab92fd47" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_org_activity_org_id" ON "organization_activity_logs" ("organization_id", "id") `);
        await queryRunner.query(`CREATE INDEX "idx_org_activity_created_brin" ON "organization_activity_logs" USING BRIN ("created_at")`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."idx_org_activity_created_brin"`);
        await queryRunner.query(`DROP INDEX "public"."idx_org_activity_org_id"`);
        await queryRunner.query(`DROP TABLE "organization_activity_logs"`);
    }

}
