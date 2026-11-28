import { Type } from 'class-transformer';
import { IsBoolean, IsIn, IsOptional } from 'class-validator';
import { SESSION_REVOC_R } from '../types/session.types';

export class RevokeSessionDto {
  @IsIn(Object.values(SESSION_REVOC_R))
  revoke_reason: string;

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  include_current_session?: boolean;
}
