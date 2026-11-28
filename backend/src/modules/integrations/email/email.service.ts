import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import 'dayjs/locale/fr';
import * as nodemailer from 'nodemailer';
import * as path from 'path';
import { promises as fs } from 'fs';
import { readdirSync, readFileSync } from 'fs';
import Handlebars from 'handlebars';
import juice from 'juice';
import { I18nService } from 'nestjs-i18n';

/**
 * Which SMTP settings the service uses. `live` reads EMAIL_*, `test`
 * reads EMAIL_*_TEST — the local mail catcher, whose messages are never
 * delivered anywhere.
 */
const EMAIL_PROFILES = ['live', 'test'] as const;
type EmailProfile = (typeof EMAIL_PROFILES)[number];
import {
  TEMPLATE_SUBJECT_MAP,
  type EmailTemplateType,
} from './types/email.types';
import { readTriStateEnv } from 'src/common/utils/env.util';

dayjs.extend(relativeTime);

/** Directory holding the email images (icons, social). */
const EMAIL_ASSETS_DIR = path.join(
  process.cwd(),
  'src/modules/integrations/email/assets/images',
);

/** Directory holding the shared Handlebars partials (header, footer, buttons, ...). */
const EMAIL_PARTIALS_DIR = path.join(
  process.cwd(),
  'src/modules/integrations/email/templates/partials',
);

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly transporter: nodemailer.Transporter;
  /** Cached CID attachment list built once from the assets/images directory. */
  private inlineAssets: nodemailer.SendMailOptions['attachments'] | null = null;
  private readonly currentConfig: {
    host: string;
    port: number;
    auth: {
      user: string;
      pass: string;
    };
    from: string;
    secure: boolean;
  };

  constructor(
    private readonly configService: ConfigService,
    private readonly i18n: I18nService,
  ) {
    const profile = this.resolveProfile();

    // Every key exists twice — EMAIL_HOST and EMAIL_HOST_TEST — so the
    // profile is just which suffix to read. That replaced six parallel
    // ternaries, where adding a seventh setting meant remembering to
    // branch it too, and forgetting meant one value silently coming from
    // the wrong side.
    const suffix = profile === 'test' ? '_TEST' : '';

    this.currentConfig = {
      host: this.configService.getOrThrow<string>(`EMAIL_HOST${suffix}`),
      port: this.configService.getOrThrow<number>(`EMAIL_PORT${suffix}`),
      auth: {
        user: this.configService.getOrThrow<string>(`EMAIL_USER${suffix}`),
        pass: this.configService.getOrThrow<string>(`EMAIL_PASSWORD${suffix}`),
      },
      from: this.configService.getOrThrow<string>(`EMAIL_FROM${suffix}`),
      secure: this.configService.getOrThrow<boolean>(
        `IS_EMAIL_SECURE${suffix}`,
      ),
    };

    // Host and port in the line: "TEST" alone doesn't tell you whether
    // mail is going to Mailpit or to a real provider, and that is the one
    // thing worth being able to confirm from the boot log.
    this.logger.log(
      `📧 Email profile "${profile}" — ${this.currentConfig.host}:${this.currentConfig.port}`,
      'EmailService',
    );

    this.registerHandlebarsHelpers();
    this.registerPartials();
    this.transporter = this.createTransporter();
  }

  /**
   * Which set of SMTP settings to use, from EMAIL_PROFILE.
   *
   * Explicit rather than inferred from NODE_ENV, because the two aren't
   * the same question. A staging box runs NODE_ENV=production but must
   * not send real mail to real customers; a developer debugging a
   * provider's rejection needs live SMTP from a development build. Tying
   * mail delivery to the build mode makes both of those impossible
   * without lying about the other.
   *
   * 'auto' reproduces the old NODE_ENV rule, so an environment that
   * has not been updated keeps behaving exactly as it did — but says so
   * in `.env` instead of leaving the variable absent.
   */
  private resolveProfile(): EmailProfile {
    const configured = this.configService
      .getOrThrow<string>('EMAIL_PROFILE')
      .trim()
      .toLowerCase();

    if ((EMAIL_PROFILES as readonly string[]).includes(configured)) {
      return configured as EmailProfile;
    }

    if (configured !== 'auto') {
      // Joi already rejects anything outside live/test/auto, so reaching
      // here means the key was read before validation or through another
      // path. Say so rather than silently picking a mailbox.
      this.logger.warn(
        `Unexpected EMAIL_PROFILE "${configured}" — expected one of ${EMAIL_PROFILES.join(', ')} or "auto". Deriving from NODE_ENV.`,
        'EmailService',
      );
    }

    return this.configService.getOrThrow<string>('NODE_ENV') === 'production'
      ? 'live'
      : 'test';
  }

  /**
   * The header/footer/buttons markup is identical across every template,
   * so it lives once as shared partials instead of being copy-pasted into
   * every .hbs file.
   */
  private registerPartials() {
    let files: string[];
    try {
      files = readdirSync(EMAIL_PARTIALS_DIR);
    } catch (error) {
      this.logger.warn(
        `Could not read email partials directory ${EMAIL_PARTIALS_DIR}: ${error instanceof Error ? error.message : error}`,
        'EmailService',
      );
      return;
    }

    for (const file of files) {
      if (!file.endsWith('.hbs')) {
        continue;
      }
      const name = file.replace(/\.hbs$/, '');
      const content = readFileSync(
        path.join(EMAIL_PARTIALS_DIR, file),
        'utf-8',
      );
      Handlebars.registerPartial(name, content);
    }
  }

  private registerHandlebarsHelpers() {
    const i18nService = this.i18n;

    Handlebars.registerHelper('t', (key: string, options?: any) => {
      try {
        const lang = options?.data?.root?.lang || 'fr';
        // The result is a SafeString, so interpolated values must be escaped
        // here — they are user-controlled (names, organization names).
        const args = Object.fromEntries(
          Object.entries(options?.hash || {}).map(([k, v]) => [
            k,
            typeof v === 'string' ? Handlebars.escapeExpression(v) : v,
          ]),
        );

        const translation = i18nService.t(key, { lang, args });

        return new Handlebars.SafeString(String(translation));
      } catch (error) {
        return key;
      }
    });

    Handlebars.registerHelper('eq', (a: any, b: any) => a === b);
    Handlebars.registerHelper('gt', (a: any, b: any) => Number(a) > Number(b));
    // Joins hash/positional args into one string — e.g. `{{concat (t 'x') " " qty}}`.
    Handlebars.registerHelper('concat', (...args: unknown[]) =>
      args.slice(0, -1).join(''),
    );
    Handlebars.registerHelper(
      'dayjs',
      // Handlebars always appends its own options object as the trailing
      // argument, even when the template passes no `format` — e.g.
      // `{{dayjs expiryTime}}` calls this as (value, handlebarsOptions), not
      // (value, undefined). A JS default parameter never kicks in because
      // that trailing arg isn't `undefined`, so `format` must be checked
      // explicitly rather than relied on to default — otherwise dayjs tries
      // to use the options object as a format string and blows up.
      (value: Date | string | number, format?: unknown) => {
        if (!value) {
          return '';
        }

        const resolvedFormat =
          typeof format === 'string' ? format : 'DD MMM YYYY HH:mm';

        const parsed = dayjs(value);
        return parsed.isValid() ? parsed.format(resolvedFormat) : String(value);
      },
    );

    // Relative, human-friendly expiry — "in 15 minutes", "in 3 hours",
    // "in a day" — instead of a raw timestamp the reader has to do math on.
    Handlebars.registerHelper('expiresIn', (value: unknown, options?: any) => {
      if (!value) {
        return '';
      }

      const parsed = dayjs(value as Date | string | number);
      if (!parsed.isValid()) {
        return '';
      }

      const lang = options?.data?.root?.lang || 'en';
      const locale = lang === 'fr' ? 'fr' : 'en';

      return parsed.locale(locale).fromNow();
    });
  }

  private createTransporter() {
    const transporter = nodemailer.createTransport({
      host: this.currentConfig.host,
      port: this.currentConfig.port,
      secure: this.currentConfig.secure,
      tls: {
        rejectUnauthorized: false,
      },

      // 'auto' (the default) sends credentials whenever the active
      // profile actually has a pair. Hardcoding false is how mail
      // silently stopped: the transport connected to Gmail, offered no
      // credentials, and every send came back "Authentication Required".
      auth: readTriStateEnv(
        this.configService,
        'EMAIL_AUTH_ENABLED',
        Boolean(this.currentConfig.auth.user && this.currentConfig.auth.pass),
      )
        ? {
            user: this.currentConfig.auth.user,
            pass: this.currentConfig.auth.pass,
          }
        : undefined,
    });

    this.verifyTransporter(transporter);

    return transporter;
  }

  // Confirms the SMTP host is reachable and the credentials are actually
  // accepted right when the transport is created, instead of finding out
  // only when the first real email fails to send. Fire-and-forget on
  // purpose — a slow/unreachable SMTP host at boot shouldn't stop the app
  // from starting, just get logged loudly so it's noticed immediately.
  private verifyTransporter(transporter: nodemailer.Transporter) {
    transporter
      .verify()
      .then(() => {
        this.logger.log(
          `✅ Email transport verified — ${this.currentConfig.host}:${this.currentConfig.port} accepted the configured credentials (${this.currentConfig.auth.user || 'no auth'}).`,
          'EmailService',
        );
      })
      .catch((error) => {
        this.logger.error(
          `❌ Email transport verification failed for ${this.currentConfig.host}:${this.currentConfig.port} (user: ${this.currentConfig.auth.user || 'none'}) — emails will likely fail to send until this is fixed: ${error instanceof Error ? error.message : error}`,
          'EmailService',
        );
      });
  }

  private async renderTemplate(
    templateName: string,
    data: any,
  ): Promise<string> {
    const name = `${templateName}.hbs`;
    const templatePath = path.join(
      process.cwd(),
      'src/modules/integrations/email/templates',
      name,
    );
    const template = await fs.readFile(templatePath, 'utf-8');

    // Compile with strict: false to allow undefined helpers to be called
    const compiledTemplate = Handlebars.compile(template);

    // Prepare context with language
    const lang = data.lang || 'en';
    const contextWithLang = {
      ...data,
      lang,
    };

    const html = compiledTemplate(contextWithLang);

    return html;
  }

  /**
   * Get translated subject for an email template based on language
   */
  getTranslatedSubject(
    templateName: EmailTemplateType,
    lang: 'en' | 'fr' | 'ar' | 'tn' = 'en',
  ): string {
    const subjectKey = TEMPLATE_SUBJECT_MAP[templateName];
    if (!subjectKey) {
      this.logger.warn(
        `No subject key found for template: ${templateName}`,
        'EmailService',
      );
      return templateName;
    }

    try {
      const subject = this.i18n.t(subjectKey, { lang });
      return String(subject);
    } catch (error) {
      this.logger.warn(
        `Failed to translate subject for template ${templateName}: ${error instanceof Error ? error.message : error}`,
        'EmailService',
      );
      return templateName;
    }
  }

  /**
   * Every PNG under assets/images is embedded as a nodemailer CID attachment
   * (filename without extension = cid), so templates can reference the real
   * Figma-exported logo/icon/social/trustbar art via `<img src="cid:logo">`
   * instead of a remote URL — inline CID attachments render reliably across
   * email clients (including Outlook desktop), unlike hotlinked images which
   * are often blocked by default. Loaded once and cached — the per-send
   * filtering down to what a given template actually uses happens in
   * sendMail, not here (see its own comment): attaching all of them
   * regardless of template is "cheap" in bytes, but Gmail correctly lists
   * any CID that isn't actually referenced in the HTML as a real
   * attachment (it has no other purpose on the message), so a template
   * using 9 of these was showing "11 pièces jointes" for the other,
   * completely unused ones.
   */
  private async getInlineAssets(): Promise<
    nodemailer.SendMailOptions['attachments']
  > {
    if (this.inlineAssets) {
      return this.inlineAssets;
    }

    try {
      const files = await fs.readdir(EMAIL_ASSETS_DIR);
      this.inlineAssets = files
        .filter((file) => file.toLowerCase().endsWith('.png'))
        .map((file) => ({
          filename: file,
          path: path.join(EMAIL_ASSETS_DIR, file),
          cid: file.replace(/\.png$/i, ''),
          // Without this, nodemailer defaults to 'attachment' — the image
          // still renders inline via cid:, but Gmail/Outlook *also* list it
          // as a separate downloadable attachment (every logo/icon showing
          // up as "11 pièces jointes" below the email body). 'inline' is
          // what actually tells the client "this is part of the body, not
          // a file the recipient downloaded".
          contentDisposition: 'inline' as const,
        }));
    } catch (error) {
      this.logger.warn(
        `Could not load email inline assets from ${EMAIL_ASSETS_DIR}: ${error instanceof Error ? error.message : error}`,
        'EmailService',
      );
      this.inlineAssets = [];
    }

    return this.inlineAssets;
  }

  /**
   * Points every `cid:` image at a hosted copy instead (EMAIL_ASSETS_URL,
   * default `${FRONTEND_URL}/email`).
   *
   * Some relays (Brevo, for one) deliver embedded images as ordinary
   * attachments. Linked images are part of the body in every client that
   * shows images; host a copy of assets/images there and keep it in step.
   */
  private linkHostedImages(
    html: string,
    assets: NonNullable<nodemailer.SendMailOptions['attachments']>,
  ): string {
    const base = (
      this.configService.get<string>('EMAIL_ASSETS_URL') ||
      `${this.configService.get<string>('FRONTEND_URL') ?? ''}/email`
    ).replace(/\/+$/, '');

    const fileByCid = new Map<string, string>();
    for (const asset of assets) {
      if ('cid' in asset && asset.cid && asset.filename) {
        fileByCid.set(asset.cid, String(asset.filename));
      }
    }

    // Whole names only: "icon-return" is a prefix of "icon-return-approved".
    return html.replace(/cid:([\w-]+)/g, (match, cid: string) => {
      const file = fileByCid.get(cid);
      return file ? `${base}/${file}` : match;
    });
  }

  async sendMail(template: string, to: string, subject: string, context: any) {
    const frontendUrl = this.configService.get<string>('FRONTEND_URL') || '';

    // Add dynamic app name, current year, and footer link defaults — every
    // template's shared footer partial references these, so templates never
    // have to pass them individually.
    const enrichedContext = {
      unsubscribeLink: `${frontendUrl}/account/notifications`,
      preferencesLink: `${frontendUrl}/account/notifications`,
      // Each icon only renders when its URL is set (see footer.hbs).
      socialLinks: {
        facebook: this.configService.get<string>('SOCIAL_FACEBOOK_URL') || '',
        instagram: this.configService.get<string>('SOCIAL_INSTAGRAM_URL') || '',
        tiktok: this.configService.get<string>('SOCIAL_TIKTOK_URL') || '',
        whatsapp: this.configService.get<string>('SOCIAL_WHATSAPP_URL') || '',
      },
      ...context,
      appName: this.configService.getOrThrow<string>('APP_NAME'),
      currentYear: new Date().getFullYear(),
    };

    // Styles copied onto each element: Outlook, Yahoo and the Gmail app
    // on non-Google accounts drop the <style> block, and the emails then
    // lost their colours, spacing and image sizes. The block is kept for
    // the clients that do read it.
    const html = juice(await this.renderTemplate(template, enrichedContext), {
      removeStyleTags: false,
      preserveMediaQueries: true,
      applyWidthAttributes: true,
      applyHeightAttributes: true,
    });

    // Use translated subject if not provided or if it's a translation key
    const finalSubject: string = this.i18n.translate('email.' + subject, {
      lang: context.lang || 'en',
    });

    console.log(`Final subject for template ${template}: ${finalSubject}`);

    // Only the images this specific template's rendered HTML actually
    // references via cid: — not the full shared set (see getInlineAssets'
    // own comment). A CID attached but never referenced has no purpose on
    // the message except being an attachment, and Gmail correctly lists
    // it as one regardless of contentDisposition.
    const inlineAssets = await this.getInlineAssets();
    const usedAssets = inlineAssets?.filter(
      (asset) => 'cid' in asset && asset.cid && html.includes(`cid:${asset.cid}`),
    );

    const hosted = this.configService.get<string>('EMAIL_IMAGES') !== 'inline';

    const mailOptions = {
      from: this.currentConfig.from,
      to,
      subject: finalSubject,
      html: hosted ? this.linkHostedImages(html, usedAssets ?? []) : html,
      attachments: hosted ? [] : usedAssets,
    };

    try {
      const info = await this.transporter.sendMail(mailOptions);

      return info;
    } catch (error) {
      this.logger.error(
        `Error sending email to ${to}: ${error instanceof Error ? error.message : error}`,
        'EmailService',
      );
      throw new Error('Error sending email');
    }
  }
}
