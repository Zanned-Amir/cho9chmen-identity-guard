import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  EMAIL_QUEUE,
  type EmailMetadata,
  EMAIL_TEMPLATES,
  EMAIL_TEMPLATES_ALWAYS_SENT,
} from './types/email.types';
import { EmailService } from './email.service';
import { AppConfigService } from 'src/modules/platform/app-config/app-config.service';

@Processor(EMAIL_QUEUE)
@Injectable()
export class EmailWorker extends WorkerHost {
  private readonly logger = new Logger(EmailWorker.name);
  constructor(
    private readonly configService: ConfigService,
    private readonly emailService: EmailService,
    private readonly appConfigService: AppConfigService,
  ) {
    super();
  }

  private readonly templateDescriptions: Record<string, string> = {
    [EMAIL_TEMPLATES.welcome]: 'Welcome',
    [EMAIL_TEMPLATES.verification]: 'Verification',
    [EMAIL_TEMPLATES.verificationOTP]: 'Verification OTP',
    [EMAIL_TEMPLATES.passwordReset]: 'Password reset',
    [EMAIL_TEMPLATES.passwordResetOTP]: 'Password reset OTP',
    [EMAIL_TEMPLATES.passwordChanged]: 'Password changed',
    [EMAIL_TEMPLATES.newDeviceLogin]: 'New device login',
    [EMAIL_TEMPLATES.changeEmail]: 'Change email confirmation',
    [EMAIL_TEMPLATES.emailChanged]: 'Email changed notification',
    [EMAIL_TEMPLATES.m2faOTP]: 'M2FA OTP',
    [EMAIL_TEMPLATES.userCreated]: 'User created',
    [EMAIL_TEMPLATES.passwordResetByAdmin]: 'Password reset by admin',
    [EMAIL_TEMPLATES.inviteBackoffice]: 'Backoffice invitation',
    [EMAIL_TEMPLATES.inviteUser]: 'User invitation',
    [EMAIL_TEMPLATES.organizationInvitation]: 'Organization invitation',
    [EMAIL_TEMPLATES.helpdeskTicketReply]: 'Helpdesk reply',
    [EMAIL_TEMPLATES.helpdeskTicketResolved]: 'Helpdesk ticket resolved',
    [EMAIL_TEMPLATES.telegramOtp]: 'Telegram OTP',
    [EMAIL_TEMPLATES.guardCompanyAlert]: 'Identity Guard company alert',
    [EMAIL_TEMPLATES.guardEnrollmentCode]: 'Identity Guard enrollment code',
  };

  async process(job: Job<EmailMetadata, any, string>): Promise<void> {
    const { template, to, subject, context } = job.data;

    try {
      if (!this.templateDescriptions[template]) {
        throw new Error(`Unknown email template: ${template}`);
      }

      // App-wide kill switch — skipped, not thrown, so a paused email
      // doesn't retry forever or show up as a failed job. Account-
      // security/lifecycle templates are exempt (see
      // EMAIL_TEMPLATES_ALWAYS_SENT's own comment) — this can never block
      // someone from resetting their password or verifying a login.
      const notificationsEnabled =
        this.appConfigService.getConfig().email_notifications_enabled;
      if (!notificationsEnabled && !EMAIL_TEMPLATES_ALWAYS_SENT.has(template)) {
        this.logger.warn(
          `📧 Email skipped — notifications disabled in app config. Template: ${template}, to: ${to}`,
        );
        return;
      }

      const { contact_email, contact_phone, address } =
        this.appConfigService.getConfig();
      await this.emailService.sendMail(template, to, subject, {
        contactLine: [contact_email, contact_phone].filter(Boolean).join('  ·  '),
        addressLine: address ?? '',
        ...context,
      });
      this.logger.log(
        `📧 ${this.templateDescriptions[template]} email sent to ${to}`,
        EmailWorker.name
      );
    } catch (error) {
      this.logger.error(
        `❌ Error processing email job ${job.id}: ${error instanceof Error ? error.message : error}`,
        EmailWorker.name
      );
      throw error;
    }
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job<EmailMetadata, any, string>) {
    this.logger.log(
      `✅ Email job ${job.id} completed - ${job.data.template} template sent to ${job.data.to}`,
      EmailWorker.name
    );
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job<EmailMetadata, any, string>, error: Error) {
    this.logger.error(
      `❌ Email job ${job.id} failed - ${job.data.template} template to ${job.data.to}: ${error.message}`,
      EmailWorker.name
    );
  }
}
