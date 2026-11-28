import { IsBoolean, IsOptional } from 'class-validator';

export class UpdateAppConfigNotificationsDto {
  @IsOptional()
  @IsBoolean()
  sms_notifications_enabled?: boolean;

  @IsOptional()
  @IsBoolean()
  email_notifications_enabled?: boolean;

  @IsOptional()
  @IsBoolean()
  push_notifications_enabled?: boolean;
}
