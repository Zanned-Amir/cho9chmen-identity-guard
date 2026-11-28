// Must be the very first import — polyfills Reflect.getMetadata, which
// every @nestjs/common/@nestjs/core decorator relies on at module-evaluation
// time. Previously this worked only incidentally, because `@nestjs/core`
// (which pulls this in as its own side effect) happened to be the first
// import in the file; a later import-sort reordered it after
// `@nestjs/common/...`, which triggers decorator evaluation before the
// polyfill loads and crashes with "Reflect.getMetadata is not a function".
// An explicit top-of-file import makes this independent of import order.
import 'reflect-metadata';
import fs from 'node:fs';
import { VersioningType } from '@nestjs/common/enums/version-type.enum';
import { ValidationPipe } from '@nestjs/common/pipes/validation.pipe';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder } from '@nestjs/swagger';
import { SwaggerModule } from '@nestjs/swagger';
import { apiReference } from '@scalar/nestjs-api-reference';
import { useContainer } from 'class-validator';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { DataSource } from 'typeorm';
import { AppModule } from './app.module';
import { RedisIoAdapter } from './common/adapters/redis-io-adapter';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { ResponseInterceptor } from './common/interceptors/response.interceptores';
import { nestLogger } from './common/logger/winston.logger';
import { setupGracefulShutdown } from './common/utils/shutdown.util';
import { transformSwaggerResponses } from './common/utils/swagger-response-transformer';
import { SystemLogInterceptor } from './modules/identity/system-log/system-log.interceptor';
import { SystemLogService } from './modules/identity/system-log/system-log.service';

declare const module: any;

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    rawBody: true,
    // Every Logger in the app writes through Winston, into the rotated
    // file the "Logs système" page reads — see winston.logger.ts.
    logger: nestLogger,
  });

  // analyze-page carries a page screenshot (~2 MB max); Nest's default is 100 kB.
  app.useBodyParser('json', { limit: '3mb' });

  app.setGlobalPrefix('api');
  app.enableVersioning({
    type: VersioningType.URI,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: false,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    })
  );

  useContainer(app.select(AppModule), { fallbackOnErrors: true });

  const configService = app.get(ConfigService);

  app.enableCors({
    origin: configService.getOrThrow<string>('FRONTEND_URL'),
    credentials: true,
  });

  const enableDocs = configService.getOrThrow<string>('NODE_ENV') !== 'production';
  const appName = configService.getOrThrow<string>('APP_NAME');
  const port = configService.getOrThrow<number>('PORT');
  const appVersion = configService.getOrThrow<string>('VERSION');
  const swaggerInfo = fs.readFileSync('swagger-info.md', 'utf8');

  if (enableDocs) {
    const config = new DocumentBuilder()
      .setTitle(appName)
      .setDescription(swaggerInfo)
      .setVersion(appVersion)
      .addSecurity('Authentication', {
        type: 'apiKey',
        in: 'cookie',
        name: 'Authentication',
        description: 'Authentication cookie for user sessions',
      })
      .addSecurity('Refresh', {
        type: 'apiKey',
        in: 'cookie',
        name: 'Refresh',
        description: 'Refresh cookie for renewing authentication tokens',
      })
      .build();

    let document = SwaggerModule.createDocument(app, config);
    document = transformSwaggerResponses(document);

    SwaggerModule.setup('api/docs', app, document, {
      swaggerUiEnabled: true,
    });

    app.use(
      '/api/scaler',
      apiReference({
        content: document,
      })
    );
  }
  const systemLogService = app.get(SystemLogService);
  app.useGlobalInterceptors(
    new ResponseInterceptor(configService),
    new SystemLogInterceptor(systemLogService)
  );

  app.useGlobalFilters(new AllExceptionsFilter(configService));

  // Socket.IO over Redis pub/sub, so gateways scale horizontally.
  const redisIoAdapter = new RedisIoAdapter(app);
  await redisIoAdapter.connectToRedis();
  app.useWebSocketAdapter(redisIoAdapter);

  app.use(cookieParser());
  app.use(helmet());

  // Hot Module Replacement (HMR) - for development use only
  if (module.hot) {
    module.hot.accept();
    module.hot.dispose(() => app.close());
  }

  await app.listen(port);

  // Stop accepting connections, let in-flight requests finish, then close
  // the database pool — forced exit after 10s.
  setupGracefulShutdown(app, app.get(DataSource), app.getHttpServer(), 10000);
}
bootstrap();
