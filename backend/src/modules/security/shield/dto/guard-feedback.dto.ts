import { IsIn, IsString, Matches, MaxLength } from 'class-validator';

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
