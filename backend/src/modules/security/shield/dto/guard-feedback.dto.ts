import { IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class CreateGuardFeedbackDto {
  /** Hostname only (never a full URL). */
  @IsString()
  @MaxLength(253)
  @Matches(/^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)+$/i)
  domain: string;

  @IsIn(['legitimate', 'should_block'])
  choice: 'legitimate' | 'should_block';

  @IsIn(['allow', 'warn', 'block'])
  verdict_action: 'allow' | 'warn' | 'block';
}

/** Backoffice: the team confirms a reported page is fake (judged from the domain and reports, never by opening it). */
export class ConfirmGuardFeedbackDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  imitated_brand?: string;
}
