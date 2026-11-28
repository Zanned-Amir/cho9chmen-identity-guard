import { DataSource, type DataSourceOptions } from 'typeorm';
import { config } from 'dotenv';
import { ConfigService } from '@nestjs/config';
import {
  readBooleanEnv,
  readTriStateEnv,
} from '../common/utils/env.util';

config();

const configService = new ConfigService();

export const dataSourceOptions: DataSourceOptions = {
  type: 'postgres',
  port: configService.getOrThrow<number>('DATABASE_PORT'),
  host: configService.getOrThrow<string>('DATABASE_HOST'),
  username: configService.getOrThrow<string>('DATABASE_USER'),
  password: configService.getOrThrow<string>('DATABASE_PASSWORD'),
  database: configService.getOrThrow<string>('DATABASE_NAME'),
  entities: ['src/modules/**/*.entity.ts'],
  migrations: ['src/database/migrations/*.ts'],
  migrationsTableName: 'migrations',
  migrationsRun: false,
  synchronize: false,
  // Mirrors app.module's rule, so `migration:run` connects the same way
  // the app does. Without it the CLI had no ssl setting at all: fine
  // against a container, but a managed provider that requires TLS would
  // refuse the migration while the running app connected happily.
  ssl: readTriStateEnv(
    configService,
    'DATABASE_SSL',
    process.env.NODE_ENV === 'production',
  )
    ? {
        rejectUnauthorized: readBooleanEnv(
          configService,
          'DATABASE_SSL_REJECT_UNAUTHORIZED',
          true,
        ),
      }
    : false,
  logging: process.env.NODE_ENV !== 'production',
  extra: {
    connectionLimit: 10,
  },
};

const dataSource = new DataSource(dataSourceOptions);

// You might want to do
// dataSource.initialize()
// but I found mine working regardless of it

export default dataSource;
