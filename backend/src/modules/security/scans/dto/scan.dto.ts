import { IsBoolean, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { SCAN_CHANNEL, type ScanChannel } from '../../security.types';

const CHANNELS = Object.values(SCAN_CHANNEL);
const LANGUAGES = ['en', 'fr', 'ar', 'aeb'];

export class CreateScanDto {
  /** The message, email body, transcript or link to check. */
  @IsString()
  @IsNotEmpty()
  @MaxLength(20000)
  content: string;

  @IsOptional()
  @IsIn(CHANNELS)
  channel?: ScanChannel;

  /** Phone number, email address or display name it came from. */
  @IsOptional()
  @IsString()
  @MaxLength(255)
  sender?: string;

  /** Language for the explanation and advice (en, fr, ar, aeb = Tunisian). */
  @IsOptional()
  @IsIn(LANGUAGES)
  language?: string;
}

/** multipart/form-data: a `file` screenshot plus these fields. */
export class CreateImageScanDto {
  @IsOptional()
  @IsIn(CHANNELS)
  channel?: ScanChannel;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  sender?: string;

  @IsOptional()
  @IsIn(LANGUAGES)
  language?: string;
}

export class ScanFeedbackDto {
  @IsIn(['correct', 'wrong'])
  feedback: 'correct' | 'wrong';
}

export class CheckIndicatorDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(512)
  value: string;
}

export class ConfirmIndicatorDto {
  @IsBoolean()
  confirmed: boolean;
}
