import { MigrationInterface, QueryRunner } from "typeorm";

export class AddHelpdesk1792198100859 implements MigrationInterface {
    name = 'AddHelpdesk1792198100859'

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Ticket numbers (TKT-000042); a sequence never hands out the same value twice.
        await queryRunner.query(`CREATE SEQUENCE IF NOT EXISTS "ticket_number_seq"`);
        await queryRunner.query(`CREATE TABLE "sla_policies" ("id" BIGSERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "name" character varying(100) NOT NULL, "priority" character varying(10) NOT NULL, "team_id" bigint, "first_response_minutes" integer NOT NULL, "resolution_minutes" integer NOT NULL, "is_active" boolean NOT NULL DEFAULT true, CONSTRAINT "PK_41b6803cef982534243a67b6302" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_sla_policies_global_priority" ON "sla_policies" ("priority") WHERE "team_id" IS NULL`);
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_sla_policies_team_priority" ON "sla_policies" ("team_id", "priority") WHERE "team_id" IS NOT NULL`);
        await queryRunner.query(`CREATE TABLE "ticket_tags" ("id" BIGSERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "name" character varying(50) NOT NULL, "color" character varying(7), CONSTRAINT "UQ_c4f3cd984bdf68e1bc7fdd78f84" UNIQUE ("name"), CONSTRAINT "PK_5818250d513d629636250d23dac" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "tickets" ("id" BIGSERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "public_id" character varying(20) NOT NULL, "subject" character varying(200) NOT NULL, "description" text NOT NULL, "status" character varying(20) NOT NULL DEFAULT 'new', "priority" character varying(10) NOT NULL DEFAULT 'medium', "category" character varying(30) NOT NULL DEFAULT 'general', "channel" character varying(20) NOT NULL DEFAULT 'web', "customer_id" bigint NOT NULL, "assignee_id" bigint, "team_id" bigint, "reference_type" character varying(50), "reference_id" character varying(100), "merged_into_ticket_id" bigint, "escalation_level" integer NOT NULL DEFAULT '0', "sla_policy_id" bigint, "first_response_due_at" TIMESTAMP WITH TIME ZONE, "resolution_due_at" TIMESTAMP WITH TIME ZONE, "sla_paused_at" TIMESTAMP WITH TIME ZONE, "first_response_breached_at" TIMESTAMP WITH TIME ZONE, "resolution_breached_at" TIMESTAMP WITH TIME ZONE, "first_response_at" TIMESTAMP WITH TIME ZONE, "last_customer_reply_at" TIMESTAMP WITH TIME ZONE, "last_agent_reply_at" TIMESTAMP WITH TIME ZONE, "resolved_at" TIMESTAMP WITH TIME ZONE, "closed_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "UQ_68e6889e77f60cb118b5337229c" UNIQUE ("public_id"), CONSTRAINT "PK_343bc942ae261cf7a1377f48fd0" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_tickets_customer" ON "tickets" ("customer_id", "id") `);
        await queryRunner.query(`CREATE INDEX "idx_tickets_assignee" ON "tickets" ("assignee_id", "status") `);
        await queryRunner.query(`CREATE INDEX "idx_tickets_team_queue" ON "tickets" ("team_id", "status", "priority") `);
        await queryRunner.query(`CREATE TABLE "ticket_messages" ("id" BIGSERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "ticket_id" bigint NOT NULL, "author_id" bigint, "author_type" character varying(10) NOT NULL, "body" text NOT NULL, "is_internal" boolean NOT NULL DEFAULT false, "edited_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_37beb692dedf7eccb4e519ccec1" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_ticket_messages_ticket" ON "ticket_messages" ("ticket_id", "id") `);
        await queryRunner.query(`CREATE TABLE "ticket_events" ("id" BIGSERIAL NOT NULL, "ticket_id" bigint NOT NULL, "actor_id" bigint, "actor_type" character varying(10) NOT NULL, "type" character varying(30) NOT NULL, "metadata" jsonb, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_d61d07653b492eca67f9bad8ec2" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_ticket_events_ticket" ON "ticket_events" ("ticket_id", "id") `);
        await queryRunner.query(`CREATE TABLE "ticket_tag_map" ("ticket_id" bigint NOT NULL, "tag_id" bigint NOT NULL, CONSTRAINT "PK_33f10d0f55474e5690d0b1a16ae" PRIMARY KEY ("ticket_id", "tag_id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_62c2edd96b656a22334bb435c4" ON "ticket_tag_map" ("ticket_id") `);
        await queryRunner.query(`CREATE INDEX "IDX_bddba9cfec9e6bb2f03fdf6d06" ON "ticket_tag_map" ("tag_id") `);
        await queryRunner.query(`ALTER TABLE "sla_policies" ADD CONSTRAINT "FK_88efed505d080ac15da79a160ae" FOREIGN KEY ("team_id") REFERENCES "app_teams"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "tickets" ADD CONSTRAINT "FK_42e4343476d9c4a46fb565a5c46" FOREIGN KEY ("customer_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "tickets" ADD CONSTRAINT "FK_dff6e2b44c9b5e177114588772f" FOREIGN KEY ("assignee_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "tickets" ADD CONSTRAINT "FK_ec5071f9de4677c9e8da947e144" FOREIGN KEY ("team_id") REFERENCES "app_teams"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "tickets" ADD CONSTRAINT "FK_37461b16afb2e10d3852858037e" FOREIGN KEY ("merged_into_ticket_id") REFERENCES "tickets"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "tickets" ADD CONSTRAINT "FK_c360b09be17eb2e10280304f606" FOREIGN KEY ("sla_policy_id") REFERENCES "sla_policies"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "ticket_messages" ADD CONSTRAINT "FK_75b3a5f421dbf7b73778da519cb" FOREIGN KEY ("ticket_id") REFERENCES "tickets"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "ticket_messages" ADD CONSTRAINT "FK_f4bb678401a3375965ddd013f94" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "ticket_events" ADD CONSTRAINT "FK_9cf43c4478294faa98129c47c21" FOREIGN KEY ("ticket_id") REFERENCES "tickets"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "ticket_tag_map" ADD CONSTRAINT "FK_62c2edd96b656a22334bb435c44" FOREIGN KEY ("ticket_id") REFERENCES "tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE`);
        await queryRunner.query(`ALTER TABLE "ticket_tag_map" ADD CONSTRAINT "FK_bddba9cfec9e6bb2f03fdf6d065" FOREIGN KEY ("tag_id") REFERENCES "ticket_tags"("id") ON DELETE CASCADE ON UPDATE CASCADE`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "ticket_tag_map" DROP CONSTRAINT "FK_bddba9cfec9e6bb2f03fdf6d065"`);
        await queryRunner.query(`ALTER TABLE "ticket_tag_map" DROP CONSTRAINT "FK_62c2edd96b656a22334bb435c44"`);
        await queryRunner.query(`ALTER TABLE "ticket_events" DROP CONSTRAINT "FK_9cf43c4478294faa98129c47c21"`);
        await queryRunner.query(`ALTER TABLE "ticket_messages" DROP CONSTRAINT "FK_f4bb678401a3375965ddd013f94"`);
        await queryRunner.query(`ALTER TABLE "ticket_messages" DROP CONSTRAINT "FK_75b3a5f421dbf7b73778da519cb"`);
        await queryRunner.query(`ALTER TABLE "tickets" DROP CONSTRAINT "FK_c360b09be17eb2e10280304f606"`);
        await queryRunner.query(`ALTER TABLE "tickets" DROP CONSTRAINT "FK_37461b16afb2e10d3852858037e"`);
        await queryRunner.query(`ALTER TABLE "tickets" DROP CONSTRAINT "FK_ec5071f9de4677c9e8da947e144"`);
        await queryRunner.query(`ALTER TABLE "tickets" DROP CONSTRAINT "FK_dff6e2b44c9b5e177114588772f"`);
        await queryRunner.query(`ALTER TABLE "tickets" DROP CONSTRAINT "FK_42e4343476d9c4a46fb565a5c46"`);
        await queryRunner.query(`ALTER TABLE "sla_policies" DROP CONSTRAINT "FK_88efed505d080ac15da79a160ae"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_bddba9cfec9e6bb2f03fdf6d06"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_62c2edd96b656a22334bb435c4"`);
        await queryRunner.query(`DROP TABLE "ticket_tag_map"`);
        await queryRunner.query(`DROP INDEX "public"."idx_ticket_events_ticket"`);
        await queryRunner.query(`DROP TABLE "ticket_events"`);
        await queryRunner.query(`DROP INDEX "public"."idx_ticket_messages_ticket"`);
        await queryRunner.query(`DROP TABLE "ticket_messages"`);
        await queryRunner.query(`DROP INDEX "public"."idx_tickets_team_queue"`);
        await queryRunner.query(`DROP INDEX "public"."idx_tickets_assignee"`);
        await queryRunner.query(`DROP INDEX "public"."idx_tickets_customer"`);
        await queryRunner.query(`DROP TABLE "tickets"`);
        await queryRunner.query(`DROP TABLE "ticket_tags"`);
        await queryRunner.query(`DROP INDEX "public"."uq_sla_policies_team_priority"`);
        await queryRunner.query(`DROP INDEX "public"."uq_sla_policies_global_priority"`);
        await queryRunner.query(`DROP TABLE "sla_policies"`);
        await queryRunner.query(`DROP SEQUENCE IF EXISTS "ticket_number_seq"`);
    }

}
