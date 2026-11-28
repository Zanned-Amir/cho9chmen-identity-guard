import { DataSource, QueryRunner } from 'typeorm';

export async function withTransaction<T>(
  dataSource: DataSource,
  work: (queryRunner: QueryRunner) => Promise<T>,
  errorHandler?: (error: unknown) => void,
  finallyHandler?: () => void,
): Promise<T> {
  const queryRunner = dataSource.createQueryRunner();

  await queryRunner.connect();
  await queryRunner.startTransaction();

  try {
    const result = await work(queryRunner);
    await queryRunner.commitTransaction();
    return result;
  } catch (error) {
    await queryRunner.rollbackTransaction();
    if (errorHandler) {
      errorHandler(error);
    }
    throw error;
  } finally {
    if (finallyHandler) {
      finallyHandler();
    }
    await queryRunner.release();
  }
}
