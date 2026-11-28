import { MigrationInterface, QueryRunner } from "typeorm";

export class AddTicketOrganization1792198927756 implements MigrationInterface {
    name = 'AddTicketOrganization1792198927756'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "tickets" ADD "organization_id" bigint`);
        await queryRunner.query(`CREATE INDEX "idx_tickets_organization" ON "tickets" ("organization_id", "id") `);
        await queryRunner.query(`ALTER TABLE "tickets" ADD CONSTRAINT "FK_613ef43a793c628ad7b22981f33" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "tickets" DROP CONSTRAINT "FK_613ef43a793c628ad7b22981f33"`);
        await queryRunner.query(`DROP INDEX "public"."idx_tickets_organization"`);
        await queryRunner.query(`ALTER TABLE "tickets" DROP COLUMN "organization_id"`);
    }

}
