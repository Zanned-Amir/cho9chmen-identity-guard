import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import Redis from 'ioredis';
import { REDIS_CLIENT } from 'src/modules/integrations/redis/constant/redis.constant';
import type {
  ServiceStatus,
  ServiceStatusReport,
} from './types/service-status.types';

@Injectable()
export class ServiceStatusService {
  private readonly logger = new Logger(ServiceStatusService.name);

  constructor(
    private readonly config: ConfigService,
    @InjectDataSource() private readonly dataSource: DataSource,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  /**
   * Every external dependency, checked in parallel.
   *
   * In parallel because sequentially this is the sum of every timeout,
   * and a page nobody waits for is a page nobody opens when something is
   * actually broken.
   */
  async getServiceStatus(): Promise<ServiceStatusReport> {
    const services = await Promise.all([
      this.checkDatabase(),
      this.checkRedis(),
      this.checkEmail(),
      this.checkStorage(),
      this.checkTurnstile(),
    ]);

    return { checked_at: new Date().toISOString(), services };
  }

  private async checkDatabase(): Promise<ServiceStatus> {
    return await this.probe(
      {
        key: 'database',
        label: 'Base de données',
        group: 'core',
        required: true,
        configured: true,
      },
      async () => {
        await this.dataSource.query('SELECT 1');
        return 'Connectée.';
      },
    );
  }

  private async checkRedis(): Promise<ServiceStatus> {
    return await this.probe(
      {
        key: 'redis',
        label: 'Redis',
        group: 'core',
        required: true,
        configured: true,
      },
      async () => {
        const pong = await this.redis.ping();

        // Named rather than left as "Redis is up": sessions, caches,
        // click counters and the carrier webhook's deduplication all live
        // here, and "Redis is down" reads as infrastructure trivia until
        // you know which of those stops.
        return pong === 'PONG'
          ? 'Sessions, caches et compteurs de clics opérationnels.'
          : `Réponse inattendue : ${pong}`;
      },
    );
  }

  /**
   * Configuration only, deliberately.
   *
   * A live check means opening an SMTP session, which some providers
   * count towards a rate limit or treat as a login attempt. Sending a
   * real message to prove the mailer works would be worse. What can be
   * said without lying is whether the credentials are there.
   */
  private checkEmail(): ServiceStatus {
    const enabled = this.config.get('ENABLE_EMAIL_SERVICE') === true;
    const host = this.config.get<string>('EMAIL_HOST');
    const user = this.config.get<string>('EMAIL_USER');
    const configured = Boolean(host && user);

    if (!enabled) {
      return this.entry({
        key: 'email',
        label: 'E-mail (SMTP)',
        group: 'messaging',
        required: true,
        configured,
        state: 'disabled',
        detail:
          'Désactivé (ENABLE_EMAIL_SERVICE) : aucun e-mail client ne part.',
      });
    }

    return this.entry({
      key: 'email',
      label: 'E-mail (SMTP)',
      group: 'messaging',
      required: true,
      configured,
      state: configured ? 'ok' : 'unconfigured',
      detail: configured
        ? `Configuré sur ${host}. Non testé : se connecter pour vérifier compterait comme une tentative de connexion chez certains fournisseurs.`
        : 'EMAIL_HOST ou EMAIL_USER manquant.',
    });
  }

  private checkStorage(): ServiceStatus {
    const bucket = this.config.get<string>('S3_BUCKET');
    const key = this.config.get<string>('S3_ACCESS_KEY_ID');
    const configured = Boolean(bucket && key);

    return this.entry({
      key: 'storage',
      label: 'Stockage des fichiers (S3)',
      group: 'storage',
      required: true,
      configured,
      state: configured ? 'ok' : 'unconfigured',
      detail: configured
        ? `Bucket ${bucket}.`
        : 'S3_BUCKET ou S3_ACCESS_KEY_ID manquant : aucune image ne peut être envoyée.',
    });
  }

  private checkTurnstile(): ServiceStatus {
    const configured = Boolean(this.config.get<string>('TURNSTILE_SECRET_KEY'));

    return this.entry({
      key: 'turnstile',
      label: 'Cloudflare Turnstile',
      group: 'core',
      required: false,
      configured,
      state: configured ? 'ok' : 'unconfigured',
      detail: configured
        ? 'Clé présente.'
        : 'TURNSTILE_SECRET_KEY manquante : si la validation anti-robot est activée côté boutique, elle refusera tous les formulaires.',
    });
  }

  /** Runs a live check and turns whatever happens into one row. */
  private async probe(
    base: Omit<ServiceStatus, 'state' | 'reachable' | 'detail' | 'latency_ms'>,
    check: () => Promise<string>,
  ): Promise<ServiceStatus> {
    const started = Date.now();

    try {
      const detail = await check();
      return {
        ...base,
        state: 'ok',
        reachable: true,
        detail,
        latency_ms: Date.now() - started,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Service check failed for ${base.key}: ${message}`);

      return {
        ...base,
        // Something the shop can run without is degraded, not down:
        // orders are still taken when GOODEX is unreachable, they just
        // get a hand-typed tracking number.
        state: base.required ? 'down' : 'degraded',
        reachable: false,
        // Trimmed, because this reaches a browser and a stack trace or a
        // connection string is not something to put on a page.
        detail: message.slice(0, 200),
        latency_ms: Date.now() - started,
      };
    }
  }

  private entry(
    status: Omit<ServiceStatus, 'reachable' | 'latency_ms'>,
  ): ServiceStatus {
    return { ...status, reachable: null, latency_ms: null };
  }
}
