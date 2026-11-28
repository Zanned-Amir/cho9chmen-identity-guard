import { INestApplication, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Server } from 'http';

export function setupGracefulShutdown(
  app: INestApplication,
  dataSource: DataSource,
  server: Server,
  timeoutMs = 10000,
) {
  const logger = new Logger('GracefulShutdown');
  let isShuttingDown = false;

  const shutdown = async (signal: string) => {
    if (isShuttingDown) return;
    isShuttingDown = true;

    logger.warn(`Received ${signal}. Starting graceful shutdown...`);

    const forceExitTimer = setTimeout(() => {
      logger.error(
        `Graceful shutdown timeout reached (${timeoutMs}ms). Forcing exit.`,
      );
      process.exit(1);
    }, timeoutMs);

    try {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
            return;
          }
          resolve();
        });
      });

      logger.log('HTTP server stopped accepting new requests.');

      if (dataSource.isInitialized) {
        await dataSource.destroy();
        logger.log('TypeORM DataSource closed.');
      }

      await app.close();
      logger.log('Nest application closed.');

      clearTimeout(forceExitTimer);
      process.exit(0);
    } catch (error) {
      clearTimeout(forceExitTimer);
      logger.error('Graceful shutdown failed', error as Error);
      process.exit(1);
    }
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}
