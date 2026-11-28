/**
 * Timezone used by scheduled jobs (@Cron) and human-readable exports.
 * A literal rather than an env read: cron decorators are evaluated when
 * their file is imported, before ConfigModule has loaded .env.
 */
export const APP_TIMEZONE = 'UTC';
