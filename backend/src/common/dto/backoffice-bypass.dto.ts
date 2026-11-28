import { IsString, Length } from 'class-validator';

export class BackofficeBypassDto {
  /**
   * The shared developer access code.
   *
   * Bounded rather than open-ended: a length cap keeps a hostile client
   * from making the server hash megabytes per attempt, and the floor
   * rejects an empty submit before it reaches the comparison.
   */
  @IsString()
  @Length(6, 200)
  code: string;
}
