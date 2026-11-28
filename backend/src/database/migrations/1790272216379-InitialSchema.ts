import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1790272216379 implements MigrationInterface {
  name = 'InitialSchema1790272216379';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "files" ("id" BIGSERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "file_name" character varying NOT NULL, "entity_type" character varying NOT NULL DEFAULT 'unknown', "entity_id" character varying, "original_name" character varying NOT NULL, "path" character varying NOT NULL, "content_type" character varying NOT NULL, "is_public" boolean NOT NULL DEFAULT false, "size_bytes" bigint NOT NULL, "metadata" jsonb, CONSTRAINT "PK_6c16b9093a142e0e7613b04a3d9" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE TABLE "app_config" ("id" BIGSERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "app_name" character varying NOT NULL DEFAULT 'My App', "address" character varying, "contact_email" character varying, "contact_phone" character varying, "timezone" character varying NOT NULL DEFAULT 'UTC', "backoffice_m2fa_enabled" boolean NOT NULL DEFAULT true, "require_email_confirmation" boolean NOT NULL DEFAULT true, "backoffice_password_policy" character varying NOT NULL DEFAULT 'min_12_with_upper_lower_number_symbol', "session_expiration_minutes" integer NOT NULL DEFAULT '43200', "alert_on_new_device" boolean NOT NULL DEFAULT true, "turnstile_enabled" boolean NOT NULL DEFAULT false, "turnstile_site_key" character varying, "is_under_maintenance" boolean NOT NULL DEFAULT false, "maintenance_message" character varying, "maintenance_blocks_backoffice" boolean NOT NULL DEFAULT false, "sms_notifications_enabled" boolean NOT NULL DEFAULT true, "email_notifications_enabled" boolean NOT NULL DEFAULT true, "push_notifications_enabled" boolean NOT NULL DEFAULT true, CONSTRAINT "PK_ccdbb6f00e8113d8953476a507b" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE TABLE "api_keys" ("id" BIGSERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "key_id" character varying(32) NOT NULL, "secret_hash" character varying(64) NOT NULL, "display_prefix" character varying(40) NOT NULL, "label" character varying(120) NOT NULL, "environment" character varying(16) NOT NULL DEFAULT 'live', "permissions" jsonb NOT NULL DEFAULT '[]'::jsonb, "status" character varying(16) NOT NULL DEFAULT 'active', "expires_at" TIMESTAMP WITH TIME ZONE, "allowed_ips" jsonb NOT NULL DEFAULT '[]'::jsonb, "last_used_at" TIMESTAMP WITH TIME ZONE, "last_used_ip" character varying(64), "previous_secret_hash" character varying(64), "previous_secret_expires_at" TIMESTAMP WITH TIME ZONE, "created_by" bigint, "revoked_at" TIMESTAMP WITH TIME ZONE, "revoked_reason" character varying(255), CONSTRAINT "PK_5c8a79801b44bd27b79228e1dad" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_d243fa737f206a31ff6e342ef5" ON "api_keys" ("status") `
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_587c54d5d82b3dfbfb59a81cb4" ON "api_keys" ("key_id") `
    );
    await queryRunner.query(
      `CREATE TABLE "activity_logs" ("id" BIGSERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "entity_type" character varying NOT NULL, "entity_id" character varying NOT NULL, "action" character varying NOT NULL, "actor_id" bigint, "message" character varying(255), "metadata" jsonb, CONSTRAINT "PK_f25287b6140c5ba18d38776a796" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE INDEX "idx_activity_logs_entity" ON "activity_logs" ("entity_type", "entity_id") `
    );
    await queryRunner.query(
      `CREATE TABLE "telegram_links" ("id" BIGSERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "user_id" bigint NOT NULL, "chat_id" character varying NOT NULL, "is_active" boolean NOT NULL DEFAULT true, "authorized_at" TIMESTAMP WITH TIME ZONE, "expires_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_5d7257e051356ddcbbd767c89b0" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE TABLE "m2fa" ("id" BIGSERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "user_id" bigint NOT NULL, "totp_enabled" boolean NOT NULL DEFAULT false, "totp_secret" text, "totp_verified_at" TIMESTAMP WITH TIME ZONE, "email_otp_last_sent_at" TIMESTAMP WITH TIME ZONE, "sms_otp_last_sent_at" TIMESTAMP WITH TIME ZONE, "backup_codes" json, "backup_codes_used" integer NOT NULL DEFAULT '0', "failed_attempts" integer NOT NULL DEFAULT '0', "last_failed_attempt_at" TIMESTAMP WITH TIME ZONE, "locked_until" TIMESTAMP WITH TIME ZONE, CONSTRAINT "UQ_53ba3b2a579c25ec65b4a6f33a5" UNIQUE ("user_id"), CONSTRAINT "REL_53ba3b2a579c25ec65b4a6f33a" UNIQUE ("user_id"), CONSTRAINT "PK_8b336f9e9eca38df1bccaf9f147" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE TYPE "public"."otp_tokens_type_enum" AS ENUM('email_verification', 'reset_password')`
    );
    await queryRunner.query(
      `CREATE TABLE "otp_tokens" ("id" BIGSERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "user_id" bigint NOT NULL, "token" text NOT NULL, "type" "public"."otp_tokens_type_enum" NOT NULL, "otp_secret" text NOT NULL, "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "UQ_77f94b6b61cd786e4af52ba8a09" UNIQUE ("token"), CONSTRAINT "UQ_13d786aaea53aa5dcc3a3748398" UNIQUE ("otp_secret"), CONSTRAINT "PK_424fa4c4152eafc0b2d929e138d" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE TABLE "sessions" ("id" BIGSERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "user_id" bigint NOT NULL, "device_fingerprint" character varying(255), "ip_address" character varying(45), "user_agent" text, "device_type" character varying(255), "meta_data" jsonb, "is_active" boolean NOT NULL DEFAULT true, "scope" character varying(50) DEFAULT 'storefront', "last_activity_at" TIMESTAMP WITH TIME ZONE DEFAULT now(), "revoked_at" TIMESTAMP WITH TIME ZONE, "revoke_reason" character varying(255), CONSTRAINT "PK_3238ef96f18b355b671619111bc" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(`CREATE INDEX "idx_user_id" ON "sessions" ("user_id") `);
    await queryRunner.query(
      `CREATE TABLE "refresh_tokens" ("id" BIGSERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "user_id" bigint NOT NULL, "session_id" bigint, "token" text NOT NULL, "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "is_revoked" boolean NOT NULL DEFAULT false, "revoked_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "UQ_4542dd2f38a61354a040ba9fd57" UNIQUE ("token"), CONSTRAINT "PK_7d8bee0204106019488c4c50ffa" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE INDEX "idx_refresh_token_user_id" ON "refresh_tokens" ("user_id") `
    );
    await queryRunner.query(
      `CREATE TYPE "public"."tokens_type_enum" AS ENUM('email_verification', 'password_reset', 'otp_password_reset', 'password_forced_reset', 'confirm_email', 'change_email', 'm2fa_setup', 'account_invitation')`
    );
    await queryRunner.query(
      `CREATE TABLE "tokens" ("id" BIGSERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "user_id" bigint NOT NULL, "type" "public"."tokens_type_enum" NOT NULL, "token" text NOT NULL, "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "UQ_6a8ca5961656d13c16c04079dd3" UNIQUE ("token"), CONSTRAINT "PK_3001e89ada36263dabf1fb6210a" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE TYPE "public"."oauth_accounts_provider_enum" AS ENUM('google', 'facebook', 'apple', 'github')`
    );
    await queryRunner.query(
      `CREATE TABLE "oauth_accounts" ("id" BIGSERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "user_id" bigint NOT NULL, "provider" "public"."oauth_accounts_provider_enum" NOT NULL, "provider_account_id" character varying NOT NULL, "provider_email" character varying, "provider_data" json, "last_used_at" TIMESTAMP WITH TIME ZONE, "is_active" boolean NOT NULL DEFAULT true, CONSTRAINT "uq_oauth_per_user_provider" UNIQUE ("user_id", "provider"), CONSTRAINT "PK_710a81523f515b78f894e33bb10" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(`CREATE INDEX "idx_oauth_user_id" ON "oauth_accounts" ("user_id") `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "idx_oauth_provider_account" ON "oauth_accounts" ("provider", "provider_account_id") `
    );
    await queryRunner.query(
      `CREATE TABLE "app_teams" ("id" BIGSERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "name" character varying NOT NULL, "slug" character varying NOT NULL, "description" character varying, "is_active" boolean NOT NULL DEFAULT true, CONSTRAINT "UQ_5d2ead703064b4821533bc79844" UNIQUE ("name"), CONSTRAINT "UQ_3a55d24375cb7053614861d0e49" UNIQUE ("slug"), CONSTRAINT "PK_dc05c42e5dfc1c3981a6556b107" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE TYPE "public"."app_team_members_role_enum" AS ENUM('LEAD', 'MEMBER')`
    );
    await queryRunner.query(
      `CREATE TABLE "app_team_members" ("id" BIGSERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "team_id" bigint NOT NULL, "user_id" bigint NOT NULL, "role" "public"."app_team_members_role_enum" NOT NULL DEFAULT 'MEMBER', "is_active" boolean NOT NULL DEFAULT true, CONSTRAINT "PK_b049dc09d94d2acdff18e31b6d0" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_06a02e35253dcfc415740e377d" ON "app_team_members" ("team_id", "user_id") `
    );
    await queryRunner.query(
      `CREATE TABLE "notifications" ("id" BIGSERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "type" character varying(100) NOT NULL, "data" jsonb NOT NULL DEFAULT '{}', "target_type" character varying(20) NOT NULL, "targeting" jsonb NOT NULL DEFAULT '{}', "scopes" text array DEFAULT '{user}', "creater_id" bigint, CONSTRAINT "PK_6a72c3c0f683f6462415e653c3a" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE TABLE "notification_recipients" ("id" BIGSERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "notification_id" bigint NOT NULL, "user_id" bigint NOT NULL, "read_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_bd5b25c456987261a38c762b223" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_notification_recipients_notification_user" ON "notification_recipients" ("notification_id", "user_id") `
    );
    await queryRunner.query(
      `CREATE INDEX "idx_notification_recipients_user_feed" ON "notification_recipients" ("user_id", "created_at", "id") `
    );
    await queryRunner.query(
      `CREATE TABLE "roles" ("id" BIGSERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "name" character varying NOT NULL, "label" character varying NOT NULL, "description" text, "permissions" jsonb DEFAULT '[]', "scopes" text array DEFAULT '{}', "is_internal" boolean NOT NULL DEFAULT false, "is_system" boolean NOT NULL DEFAULT false, "level" integer NOT NULL DEFAULT '0', CONSTRAINT "UQ_648e3f5447f725579d7d4ffdfb7" UNIQUE ("name"), CONSTRAINT "UQ_54dfc4a418c052c458703ae7d84" UNIQUE ("label"), CONSTRAINT "PK_c1433d71a4838793a49dcad46ab" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE TABLE "user_addresses" ("id" BIGSERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "user_id" bigint NOT NULL, "full_name" character varying(100) NOT NULL, "phone" character varying(20) NOT NULL, "address_line1" character varying(255) NOT NULL, "address_line2" character varying(255), "city" character varying(100), "state" character varying(100), "postal_code" character varying(20), "country" character varying(100), "label" character varying(20), "is_default" boolean NOT NULL DEFAULT false, CONSTRAINT "PK_8abbeb5e3239ff7877088ffc25b" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE TABLE "user_settings" ("id" BIGSERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "user_id" bigint NOT NULL, "theme" character varying NOT NULL DEFAULT 'light', "language" character varying NOT NULL DEFAULT 'fr', "notifications_enabled" boolean NOT NULL DEFAULT true, "preferences" jsonb NOT NULL DEFAULT '{}', "onboarding" jsonb, CONSTRAINT "UQ_4ed056b9344e6f7d8d46ec4b302" UNIQUE ("user_id"), CONSTRAINT "REL_4ed056b9344e6f7d8d46ec4b30" UNIQUE ("user_id"), CONSTRAINT "PK_00f004f5922a0744d174530d639" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE TYPE "public"."users_status_enum" AS ENUM('inactive', 'active', 'suspended', 'deactivated', 'soft_deleted')`
    );
    await queryRunner.query(
      `CREATE TABLE "users" ("id" BIGSERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "email" character varying NOT NULL, "password" character varying NOT NULL, "phone_number" character varying, "full_name" character varying NOT NULL, "status" "public"."users_status_enum" NOT NULL DEFAULT 'active', "is_verified" boolean NOT NULL DEFAULT false, "is_m2fa_enabled" boolean NOT NULL DEFAULT false, "on_boarding_completed" boolean NOT NULL DEFAULT false, "last_login_at" TIMESTAMP WITH TIME ZONE, "password_reset_required" boolean NOT NULL DEFAULT false, "suspended_at" TIMESTAMP WITH TIME ZONE, "suspension_ends_at" TIMESTAMP WITH TIME ZONE, "suspension_reason" character varying, CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"), CONSTRAINT "UQ_17d1817f241f10a3dbafb169fd2" UNIQUE ("phone_number"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE TABLE "push_devices" ("id" BIGSERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "user_id" bigint NOT NULL, "device_id" character varying(255), "token" character varying NOT NULL, "platform" character varying NOT NULL, "provider" character varying NOT NULL DEFAULT 'expo', "device_name" character varying, "app_version" character varying, "is_active" boolean NOT NULL DEFAULT true, "last_seen_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_46b68decfd1164e1a796f48dc4a" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_push_devices_token" ON "push_devices" ("token") `
    );
    await queryRunner.query(
      `CREATE TABLE "admin_activity_logs" ("id" BIGSERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "actor_id" bigint, "actor_name" character varying(255), "actor_email" character varying(255), "action" character varying NOT NULL, "status" character varying NOT NULL DEFAULT 'success', "target_type" character varying(50), "target_id" character varying(255), "target_label" character varying(255), "message" character varying(255), "ip_address" character varying(64), "metadata" jsonb, CONSTRAINT "PK_5038e337eb909194ee0203d90de" PRIMARY KEY ("id"))`
    );
    await queryRunner.query(
      `CREATE TABLE "user_roles" ("user_id" bigint NOT NULL, "role_id" bigint NOT NULL, CONSTRAINT "PK_23ed6f04fe43066df08379fd034" PRIMARY KEY ("user_id", "role_id"))`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_87b8888186ca9769c960e92687" ON "user_roles" ("user_id") `
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_b23c65e50a758245a33ee35fda" ON "user_roles" ("role_id") `
    );
    await queryRunner.query(
      `ALTER TABLE "m2fa" ADD CONSTRAINT "FK_53ba3b2a579c25ec65b4a6f33a5" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "otp_tokens" ADD CONSTRAINT "FK_7003728e208144a06a974b2dbe2" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "sessions" ADD CONSTRAINT "fk_session_user_id" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "refresh_tokens" ADD CONSTRAINT "fk_refresh_token_user_id" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "refresh_tokens" ADD CONSTRAINT "fk_refresh_token_session_id" FOREIGN KEY ("session_id") REFERENCES "sessions"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "tokens" ADD CONSTRAINT "FK_8769073e38c365f315426554ca5" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "oauth_accounts" ADD CONSTRAINT "fk_user_oauth_accounts_user_id" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "app_team_members" ADD CONSTRAINT "FK_2d9e0be82c16ba542c654312bcb" FOREIGN KEY ("team_id") REFERENCES "app_teams"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "app_team_members" ADD CONSTRAINT "FK_7200a30b94d34f57b3cf9c053e8" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "notification_recipients" ADD CONSTRAINT "FK_021580b5aa0ee301ee359752b45" FOREIGN KEY ("notification_id") REFERENCES "notifications"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "notification_recipients" ADD CONSTRAINT "FK_3c1147687827d3dd27ebfb4a4af" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "user_addresses" ADD CONSTRAINT "FK_7a5100ce0548ef27a6f1533a5ce" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "user_settings" ADD CONSTRAINT "FK_4ed056b9344e6f7d8d46ec4b302" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "push_devices" ADD CONSTRAINT "FK_80fd9275e4f18bf43e5b7008a19" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE "user_roles" ADD CONSTRAINT "FK_87b8888186ca9769c960e926870" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE`
    );
    await queryRunner.query(
      `ALTER TABLE "user_roles" ADD CONSTRAINT "FK_b23c65e50a758245a33ee35fda1" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "user_roles" DROP CONSTRAINT "FK_b23c65e50a758245a33ee35fda1"`
    );
    await queryRunner.query(
      `ALTER TABLE "user_roles" DROP CONSTRAINT "FK_87b8888186ca9769c960e926870"`
    );
    await queryRunner.query(
      `ALTER TABLE "push_devices" DROP CONSTRAINT "FK_80fd9275e4f18bf43e5b7008a19"`
    );
    await queryRunner.query(
      `ALTER TABLE "user_settings" DROP CONSTRAINT "FK_4ed056b9344e6f7d8d46ec4b302"`
    );
    await queryRunner.query(
      `ALTER TABLE "user_addresses" DROP CONSTRAINT "FK_7a5100ce0548ef27a6f1533a5ce"`
    );
    await queryRunner.query(
      `ALTER TABLE "notification_recipients" DROP CONSTRAINT "FK_3c1147687827d3dd27ebfb4a4af"`
    );
    await queryRunner.query(
      `ALTER TABLE "notification_recipients" DROP CONSTRAINT "FK_021580b5aa0ee301ee359752b45"`
    );
    await queryRunner.query(
      `ALTER TABLE "app_team_members" DROP CONSTRAINT "FK_7200a30b94d34f57b3cf9c053e8"`
    );
    await queryRunner.query(
      `ALTER TABLE "app_team_members" DROP CONSTRAINT "FK_2d9e0be82c16ba542c654312bcb"`
    );
    await queryRunner.query(
      `ALTER TABLE "oauth_accounts" DROP CONSTRAINT "fk_user_oauth_accounts_user_id"`
    );
    await queryRunner.query(
      `ALTER TABLE "tokens" DROP CONSTRAINT "FK_8769073e38c365f315426554ca5"`
    );
    await queryRunner.query(
      `ALTER TABLE "refresh_tokens" DROP CONSTRAINT "fk_refresh_token_session_id"`
    );
    await queryRunner.query(
      `ALTER TABLE "refresh_tokens" DROP CONSTRAINT "fk_refresh_token_user_id"`
    );
    await queryRunner.query(`ALTER TABLE "sessions" DROP CONSTRAINT "fk_session_user_id"`);
    await queryRunner.query(
      `ALTER TABLE "otp_tokens" DROP CONSTRAINT "FK_7003728e208144a06a974b2dbe2"`
    );
    await queryRunner.query(`ALTER TABLE "m2fa" DROP CONSTRAINT "FK_53ba3b2a579c25ec65b4a6f33a5"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_b23c65e50a758245a33ee35fda"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_87b8888186ca9769c960e92687"`);
    await queryRunner.query(`DROP TABLE "user_roles"`);
    await queryRunner.query(`DROP TABLE "admin_activity_logs"`);
    await queryRunner.query(`DROP INDEX "public"."uq_push_devices_token"`);
    await queryRunner.query(`DROP TABLE "push_devices"`);
    await queryRunner.query(`DROP TABLE "users"`);
    await queryRunner.query(`DROP TYPE "public"."users_status_enum"`);
    await queryRunner.query(`DROP TABLE "user_settings"`);
    await queryRunner.query(`DROP TABLE "user_addresses"`);
    await queryRunner.query(`DROP TABLE "roles"`);
    await queryRunner.query(`DROP INDEX "public"."idx_notification_recipients_user_feed"`);
    await queryRunner.query(`DROP INDEX "public"."uq_notification_recipients_notification_user"`);
    await queryRunner.query(`DROP TABLE "notification_recipients"`);
    await queryRunner.query(`DROP TABLE "notifications"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_06a02e35253dcfc415740e377d"`);
    await queryRunner.query(`DROP TABLE "app_team_members"`);
    await queryRunner.query(`DROP TYPE "public"."app_team_members_role_enum"`);
    await queryRunner.query(`DROP TABLE "app_teams"`);
    await queryRunner.query(`DROP INDEX "public"."idx_oauth_provider_account"`);
    await queryRunner.query(`DROP INDEX "public"."idx_oauth_user_id"`);
    await queryRunner.query(`DROP TABLE "oauth_accounts"`);
    await queryRunner.query(`DROP TYPE "public"."oauth_accounts_provider_enum"`);
    await queryRunner.query(`DROP TABLE "tokens"`);
    await queryRunner.query(`DROP TYPE "public"."tokens_type_enum"`);
    await queryRunner.query(`DROP INDEX "public"."idx_refresh_token_user_id"`);
    await queryRunner.query(`DROP TABLE "refresh_tokens"`);
    await queryRunner.query(`DROP INDEX "public"."idx_user_id"`);
    await queryRunner.query(`DROP TABLE "sessions"`);
    await queryRunner.query(`DROP TABLE "otp_tokens"`);
    await queryRunner.query(`DROP TYPE "public"."otp_tokens_type_enum"`);
    await queryRunner.query(`DROP TABLE "m2fa"`);
    await queryRunner.query(`DROP TABLE "telegram_links"`);
    await queryRunner.query(`DROP INDEX "public"."idx_activity_logs_entity"`);
    await queryRunner.query(`DROP TABLE "activity_logs"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_587c54d5d82b3dfbfb59a81cb4"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_d243fa737f206a31ff6e342ef5"`);
    await queryRunner.query(`DROP TABLE "api_keys"`);
    await queryRunner.query(`DROP TABLE "app_config"`);
    await queryRunner.query(`DROP TABLE "files"`);
  }
}
