import { ConfigService } from '@nestjs/config';
import { S3_CLIENT } from './constant/files.constant';
import type { Provider } from '@nestjs/common';
import { S3Client } from '@aws-sdk/client-s3';
// s3 provider
export const S3Provider: Provider = {
  provide: S3_CLIENT,
  inject: [ConfigService],
  useFactory: (config: ConfigService) =>
    new S3Client({
      region: config.getOrThrow('S3_REGION'),
      credentials: {
        accessKeyId: config.getOrThrow('S3_ACCESS_KEY_ID'),
        secretAccessKey: config.getOrThrow('S3_SECRET_ACCESS_KEY'),
      },
    }),
};
// minio provider

export const MinioProvider: Provider = {
  provide: S3_CLIENT,
  inject: [ConfigService],
  useFactory: (config: ConfigService) =>
    new S3Client({
      region: 'us-east-1', // arbitrary for MinIO
      endpoint: config.getOrThrow('S3_ENDPOINT'), // MinIO server URL
      forcePathStyle: true, // required for MinIO
      credentials: {
        accessKeyId: config.getOrThrow('S3_ACCESS_KEY_ID'),
        secretAccessKey: config.getOrThrow('S3_SECRET_ACCESS_KEY'),
      },
    }),
};

export const RustFsProvider: Provider = {
  provide: S3_CLIENT,
  inject: [ConfigService],
  useFactory: (config: ConfigService) =>
    new S3Client({
      region: config.getOrThrow('S3_REGION'),
      endpoint: config.getOrThrow('S3_ENDPOINT'),
      credentials: {
        accessKeyId: config.getOrThrow('S3_ACCESS_KEY_ID'),
        secretAccessKey: config.getOrThrow('S3_SECRET_ACCESS_KEY'),
      },
    }),
};
