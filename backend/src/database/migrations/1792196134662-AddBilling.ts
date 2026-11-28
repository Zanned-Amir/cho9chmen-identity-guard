import { MigrationInterface, QueryRunner } from "typeorm";

export class AddBilling1792196134662 implements MigrationInterface {
    name = 'AddBilling1792196134662'

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Invoice numbers (INV-<year>-<seq>); a sequence never hands out the same value twice.
        await queryRunner.query(`CREATE SEQUENCE IF NOT EXISTS "invoice_number_seq"`);
        await queryRunner.query(`CREATE TABLE "plan_prices" ("id" BIGSERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "plan_id" bigint NOT NULL, "currency" character varying(3) NOT NULL, "amount_minor" bigint NOT NULL, CONSTRAINT "uq_plan_price_currency" UNIQUE ("plan_id", "currency"), CONSTRAINT "PK_69b05dce9891d42a3d0fc77eec1" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "plans" ("id" BIGSERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "code" character varying(50) NOT NULL, "name" character varying(100) NOT NULL, "description" text, "interval" character varying(10) NOT NULL DEFAULT 'month', "trial_days" integer NOT NULL DEFAULT '0', "features" jsonb NOT NULL DEFAULT '{}', "is_active" boolean NOT NULL DEFAULT true, "sort_order" integer NOT NULL DEFAULT '0', CONSTRAINT "UQ_95f7ef3fc4c31a3545b4d825dd4" UNIQUE ("code"), CONSTRAINT "PK_3720521a81c7c24fe9b7202ba61" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "subscriptions" ("id" BIGSERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "payer_type" character varying(20) NOT NULL, "payer_id" bigint NOT NULL, "plan_id" bigint NOT NULL, "currency" character varying(3) NOT NULL, "status" character varying(20) NOT NULL DEFAULT 'incomplete', "current_period_start" TIMESTAMP WITH TIME ZONE, "current_period_end" TIMESTAMP WITH TIME ZONE, "trial_ends_at" TIMESTAMP WITH TIME ZONE, "cancel_at_period_end" boolean NOT NULL DEFAULT false, "pending_plan_id" bigint, "canceled_at" TIMESTAMP WITH TIME ZONE, "ended_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_a87248d73155605cf782be9ee5e" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_subscriptions_status_period" ON "subscriptions" ("status", "current_period_end") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_subscriptions_live_payer" ON "subscriptions" ("payer_type", "payer_id") WHERE "status" IN ('incomplete', 'trialing', 'active', 'past_due')`);
        await queryRunner.query(`CREATE TABLE "invoices" ("id" BIGSERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "payer_type" character varying(20) NOT NULL, "payer_id" bigint NOT NULL, "subscription_id" bigint, "number" character varying(30), "status" character varying(20) NOT NULL DEFAULT 'draft', "currency" character varying(3) NOT NULL, "items" jsonb NOT NULL, "subtotal_minor" bigint NOT NULL, "tax_minor" bigint NOT NULL, "total_minor" bigint NOT NULL, "description" character varying(255), "billing_details" jsonb, "period_start" TIMESTAMP WITH TIME ZONE, "period_end" TIMESTAMP WITH TIME ZONE, "issued_at" TIMESTAMP WITH TIME ZONE, "due_at" TIMESTAMP WITH TIME ZONE, "paid_at" TIMESTAMP WITH TIME ZONE, "voided_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "UQ_6b20aa66f2a835a4f2fbde48724" UNIQUE ("number"), CONSTRAINT "PK_668cef7c22a427fd822cc1be3ce" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_invoices_payer" ON "invoices" ("payer_type", "payer_id", "id") `);
        await queryRunner.query(`CREATE TABLE "payments" ("id" BIGSERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "reference" character varying(40) NOT NULL, "invoice_id" bigint NOT NULL, "provider" character varying(20) NOT NULL, "provider_payment_id" character varying(255), "status" character varying(20) NOT NULL DEFAULT 'pending', "amount_minor" bigint NOT NULL, "currency" character varying(3) NOT NULL, "refunded_minor" bigint NOT NULL DEFAULT '0', "checkout_url" text, "failure_reason" character varying(255), "provider_data" jsonb, "initiated_by_id" bigint, "paid_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "UQ_866ddee0e17d9385b4e3b86851d" UNIQUE ("reference"), CONSTRAINT "PK_197ab7af18c93fbb0c9b28b4a59" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_payments_invoice" ON "payments" ("invoice_id") `);
        await queryRunner.query(`CREATE INDEX "idx_payments_status_created" ON "payments" ("status", "created_at") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_payments_provider_payment" ON "payments" ("provider", "provider_payment_id") WHERE "provider_payment_id" IS NOT NULL`);
        await queryRunner.query(`CREATE TABLE "payment_webhook_events" ("id" BIGSERIAL NOT NULL, "provider" character varying(20) NOT NULL, "event_id" character varying(255) NOT NULL, "received_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "uq_payment_webhook_event" UNIQUE ("provider", "event_id"), CONSTRAINT "PK_750875e71d97974be92cee813ba" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "plan_prices" ADD CONSTRAINT "FK_486db649897ac5901b8e93e5b7d" FOREIGN KEY ("plan_id") REFERENCES "plans"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "subscriptions" ADD CONSTRAINT "FK_e45fca5d912c3a2fab512ac25dc" FOREIGN KEY ("plan_id") REFERENCES "plans"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "subscriptions" ADD CONSTRAINT "FK_ddf3ef53ffc083fcff7c5448412" FOREIGN KEY ("pending_plan_id") REFERENCES "plans"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "invoices" ADD CONSTRAINT "FK_5152c0aa0f851d9b95972b442e0" FOREIGN KEY ("subscription_id") REFERENCES "subscriptions"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "payments" ADD CONSTRAINT "FK_563a5e248518c623eebd987d43e" FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "payments" DROP CONSTRAINT "FK_563a5e248518c623eebd987d43e"`);
        await queryRunner.query(`ALTER TABLE "invoices" DROP CONSTRAINT "FK_5152c0aa0f851d9b95972b442e0"`);
        await queryRunner.query(`ALTER TABLE "subscriptions" DROP CONSTRAINT "FK_ddf3ef53ffc083fcff7c5448412"`);
        await queryRunner.query(`ALTER TABLE "subscriptions" DROP CONSTRAINT "FK_e45fca5d912c3a2fab512ac25dc"`);
        await queryRunner.query(`ALTER TABLE "plan_prices" DROP CONSTRAINT "FK_486db649897ac5901b8e93e5b7d"`);
        await queryRunner.query(`DROP TABLE "payment_webhook_events"`);
        await queryRunner.query(`DROP INDEX "public"."uq_payments_provider_payment"`);
        await queryRunner.query(`DROP INDEX "public"."idx_payments_status_created"`);
        await queryRunner.query(`DROP INDEX "public"."idx_payments_invoice"`);
        await queryRunner.query(`DROP TABLE "payments"`);
        await queryRunner.query(`DROP INDEX "public"."idx_invoices_payer"`);
        await queryRunner.query(`DROP TABLE "invoices"`);
        await queryRunner.query(`DROP INDEX "public"."uq_subscriptions_live_payer"`);
        await queryRunner.query(`DROP INDEX "public"."idx_subscriptions_status_period"`);
        await queryRunner.query(`DROP TABLE "subscriptions"`);
        await queryRunner.query(`DROP TABLE "plans"`);
        await queryRunner.query(`DROP TABLE "plan_prices"`);
        await queryRunner.query(`DROP SEQUENCE IF EXISTS "invoice_number_seq"`);
    }

}
