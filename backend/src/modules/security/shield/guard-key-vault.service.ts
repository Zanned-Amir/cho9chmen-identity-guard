import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/** Encrypts companies' AI keys at rest (AES-256-GCM). Output: base64(iv | tag | ciphertext). */
@Injectable()
export class GuardKeyVaultService {
  private readonly logger = new Logger(GuardKeyVaultService.name);
  private readonly key: Buffer;

  constructor(config: ConfigService) {
    let secret = config.get<string>('GUARD_KEY_SECRET');
    if (!secret) {
      if (config.get<string>('NODE_ENV') === 'production') {
        throw new Error('GUARD_KEY_SECRET is required in production');
      }
      this.logger.warn('GUARD_KEY_SECRET is not set: deriving a dev-only key from JWT_SECRET.');
      secret = `dev-guard-keys:${config.get<string>('JWT_SECRET') ?? ''}`;
    }
    this.key = createHash('sha256').update(secret).digest();
  }

  encryptSecret(plain: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64');
  }

  decryptSecret(encoded: string): string | null {
    try {
      const raw = Buffer.from(encoded, 'base64');
      const decipher = createDecipheriv('aes-256-gcm', this.key, raw.subarray(0, 12));
      decipher.setAuthTag(raw.subarray(12, 28));
      return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8');
    } catch {
      this.logger.error('A company AI key could not be decrypted (GUARD_KEY_SECRET changed?)');
      return null;
    }
  }
}
