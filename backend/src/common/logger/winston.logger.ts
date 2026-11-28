import * as path from 'node:path';
import { utilities as nestWinstonUtilities, WinstonModule } from 'nest-winston';
import * as winston from 'winston';
import 'winston-daily-rotate-file';

/** Where the backend's own log files live, relative to where it runs. */
export const LOG_DIR = path.join(process.cwd(), 'logs');

/** app-2026-09-22.log, plus app-2026-09-22.log.1 etc. once a day passes
 * the size cap. The "Logs système" page reads exactly these. */
export const APP_LOG_FILE_PATTERN = /^app-\d{4}-\d{2}-\d{2}\.log(\.\d+)?$/;

/**
 * The one logger the backend writes through.
 *
 * Everything lands in a single JSON file that rotates daily, keeps 14 days
 * and caps each file at 20MB: the app's own messages (startup, warnings,
 * errors with their stack) and one line per HTTP request from
 * SystemLogInterceptor. The "Logs système" page reads that same file, so
 * there is one record of what happened rather than a second hand-written
 * file beside it — which is what logs/system.log was, growing forever and
 * read whole on every page load.
 *
 * The console transport stays for PM2 and local development: it is the
 * readable stream a person watches, the file is the one the page queries.
 */
export const winstonLogger = winston.createLogger({
  level: 'info',
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.timestamp(),
        nestWinstonUtilities.format.nestLike(process.env.APP_NAME || 'Backend', {
          colors: process.env.NODE_ENV !== 'production',
          prettyPrint: true,
        }),
      ),
    }),
    new winston.transports.DailyRotateFile({
      dirname: LOG_DIR,
      filename: 'app-%DATE%.log',
      datePattern: 'YYYY-MM-DD',
      maxSize: '20m',
      maxFiles: '14d',
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.errors({ stack: true }),
        winston.format.json(),
      ),
    }),
  ],
});

/** Nest's LoggerService over the same instance, for NestFactory.create. */
export const nestLogger = WinstonModule.createLogger({ instance: winstonLogger });
