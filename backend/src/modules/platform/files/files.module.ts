// files.module.ts
import {
  Global,
  type DynamicModule,
  Module,
  type ModuleMetadata,
  type Provider,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FilesService } from './files.service';
import { FilesController } from './files.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FileReference } from './entities/file.entity';
import type { FilesModuleOptions } from './types/files.types';
import { MinioProvider, RustFsProvider, S3Provider } from './provider';
import { S3_CLIENT } from './constant/files.constant';

export interface FilesModuleAsyncOptions extends Pick<
  ModuleMetadata,
  'imports'
> {
  useFactory: (
    ...args: any[]
  ) => FilesModuleOptions | Promise<FilesModuleOptions>;
  inject?: any[];
}

@Global()
@Module({})
export class FilesModule {
  static register(options: FilesModuleOptions): DynamicModule {
    const provider = FilesModule.resolveProvider(options.provider);
    return {
      module: FilesModule,
      global: true,
      imports: [TypeOrmModule.forFeature([FileReference])],
      providers: [FilesService, provider],
      controllers: [FilesController],
      exports: [FilesService, S3_CLIENT],
    };
  }

  static registerAsync(options: FilesModuleAsyncOptions): DynamicModule {
    return {
      module: FilesModule,
      global: true,
      imports: [
        TypeOrmModule.forFeature([FileReference]),
        ...(options.imports ?? []),
      ],
      providers: [
        FilesService,
        {
          provide: 'FILES_OPTIONS',
          useFactory: options.useFactory,
          inject: options.inject ?? [],
        },
        {
          provide: S3_CLIENT,
          useFactory: (
            filesOptions: FilesModuleOptions,
            config: ConfigService,
          ) => {
            const provider = FilesModule.resolveProvider(
              filesOptions.provider,
            ) as {
              useFactory: (config: ConfigService) => any;
            };
            return provider.useFactory(config);
          },
          inject: ['FILES_OPTIONS', ConfigService],
        },
      ],
      controllers: [FilesController],
      exports: [FilesService, S3_CLIENT],
    };
  }

  private static resolveProvider(type: string): Provider {
    if (type === 's3') return S3Provider;
    if (type === 'minio') return MinioProvider;
    if (type === 'rustfs') return RustFsProvider;
    throw new Error(`Invalid S3_PROVIDER: "${type}"`);
  }
}
